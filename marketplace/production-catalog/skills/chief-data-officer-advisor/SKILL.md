---
name: "chief-data-officer-advisor"
description: "Use for data strategy decisions: training models on customer data, warehouse vs lakehouse vs mesh, valuing data for a raise or M&A, or data hiring order. Runs ai_training_data_audit.py, data_product_strategy_picker.py and data_asset_valuator.py."
license: MIT
metadata:
  version: 1.0.0
  author: Alireza Rezvani
  category: c-level
  domain: chief-data-officer-leadership
  updated: 2026-05-12
  python-tools: ai_training_data_audit.py, data_product_strategy_picker.py, data_asset_valuator.py
  frameworks: training-data-rights-matrix, data-product-strategy, customer-data-as-asset, data-team-org-evolution
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `references/ai_training_data_rights.md`
- `references/customer_data_as_asset.md`
- `references/data_product_strategy.md`
- `references/data_team_org_evolution.md`
- `scripts/ai_training_data_audit.py`
- `scripts/data_asset_valuator.py`
- `scripts/data_product_strategy_picker.py`

Save the scripts together in one folder before running them.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.



References to other skills (paths starting with `../` or naming another skill) are left as written; they resolve to that skill's own staged file in the catalog.


# Chief Data Officer Advisor

Strategic data leadership for startup CDOs and founders without one. **Four decisions, no surveys:**

1. **Can we train our model on this data?** — origin × consent × use-case matrix
2. **Warehouse, lakehouse, or mesh — and what do we build vs buy?** — stage-driven architecture
3. **What is our customer data worth?** — strategic value + M&A multiplier + productization paths
4. **What data role do we hire next?** — stage-to-role map, centralize-vs-embed trigger

This skill does **not** cover tactical data engineering. For schema design, observability, query optimization, RAG, or ML platform implementation, see `engineering/database-designer/`, `engineering/observability-designer/`, `engineering/data-quality-auditor/`, `engineering/sql-database-assistant/`, `engineering/rag-architect/`, `engineering/llm-cost-optimizer/`.

## Keywords

CDO, chief data officer, AI training data, consent provenance, training rights, GDPR Article 6 lawful basis, GDPR Article 22, EU AI Act high-risk, ePrivacy, copyright fair use, hiQ v. LinkedIn, scraped data, synthetic data, data product, data mesh, lakehouse, medallion architecture, dbt, Snowflake, BigQuery, Databricks, Fivetran, Airbyte, reverse ETL, feature store, customer data as asset, data monetization, data productization, anonymization, k-anonymity, differential privacy, M&A data diligence, data org, analytics engineer, data engineer, data scientist, data product manager, centralize vs embed, hub and spoke

## Quick Start

```bash
# Audit data sources for AI training eligibility
python3 the `scripts/ai_training_data_audit.py` section below                              # uses embedded sample
python3 the `scripts/ai_training_data_audit.py` section below path/to/sources.json

# Pick data architecture + build-vs-buy + sequencing
python3 the `scripts/data_product_strategy_picker.py` section below                        # uses embedded Series A SaaS
python3 the `scripts/data_product_strategy_picker.py` section below path/to/profile.json

# Value the customer data corpus + productization viability
python3 the `scripts/data_asset_valuator.py` section below                                 # uses embedded B2B sample
python3 the `scripts/data_asset_valuator.py` section below path/to/corpus.json
```

## Key Questions (ask these first)

- **What decision does this data drive?** (If none, why are we collecting it?)
- **What's the consent provenance of every source we want to train on?** (TOS-only is not the same as explicit opt-in.)
- **Who are the internal data consumers, and how many distinct domains do they span?** (Drives centralize-vs-embed and warehouse-vs-mesh.)
- **In an M&A scenario, is our data a moat or a liability?** (Customer carve-outs in MSAs can flip the answer.)
- **Are we hiring an analytics engineer or a data scientist next?** (They solve different problems; founders confuse them.)
- **Have we run an anonymization audit before any external sharing?** (k-anonymity ≥ 5 is the floor, not the ceiling.)

## Core Responsibilities

### 1. AI Training Data Rights

The 2026 question every startup is facing: **can we use customer data to train our model?**

The answer is rarely binary. It depends on three independent dimensions:

| Dimension | Values |
|---|---|
| **Origin** | 1st-party-explicit-opt-in / 1st-party-TOS-only / partner-licensed / scraped / synthetic |
| **Data class** | Anonymous aggregate / behavioral / PII / 3rd-party content / regulated (PHI, PCI, kids) |
| **Use case** | In-product personalization / fine-tune our model / train foundation model / external sharing |

Each combination produces GO / MITIGATE / NO-GO. **Run** the `scripts/ai_training_data_audit.py` section below on a JSON inventory of sources.

See the `references/ai_training_data_rights.md` section below for the full matrix + GDPR Art. 6 lawful basis decision tree + EU AI Act high-risk triggers.

### 2. Data Product Strategy

**Architecture choice (warehouse vs lakehouse vs mesh) is stage-driven, not preference-driven:**

- **Warehouse only** (Snowflake / BigQuery / Postgres): ≤5 data consumers, <2TB, no ML use cases
- **Lakehouse** (warehouse + object storage, often Databricks or Snowflake-with-Iceberg): 5–25 data consumers, 2TB–1PB, 1–3 ML use cases
- **Data mesh**: 25+ data consumers across 4+ domains, federated ownership culture in place

**Build vs buy is decided per layer:**

| Layer | Buy unless | Build only if |
|---|---|---|
| Storage / warehouse | Never build | (You’re a data infra company) |
| ELT / ingest | Never build | Source isn’t supported by Fivetran/Airbyte |
| Modeling (dbt) | Always build | This is your IP |
| BI / dashboards | Buy at <100 consumers | Embedded analytics for customers |
| Feature store | Defer until 3+ prod models | Then build OR buy Tecton/Hopsworks |
| ML platform | Defer until 5+ prod models | Then buy SageMaker/Vertex/Databricks |

**Run** the `scripts/data_product_strategy_picker.py` section below for a stage-specific recommendation. See the `references/data_product_strategy.md` section below for kill criteria per architecture and the build-vs-buy decision tree.

### 3. B2B Customer-Data-as-Asset

**The shift:** at Series B+, customer data is no longer just operational — it’s an asset that can be:
- A defensibility moat (replicating requires years of customer cohort)
- An M&A multiplier (1.2x–2x ARR uplift for strategic buyers)
- A direct revenue stream (anonymized industry benchmarks, embedding endpoints, licensing)

But it can also be a **liability**:
- 47/380 customers with MSA carve-outs makes productization legally infeasible
- Anonymization audits often reveal re-identification risk above tolerable thresholds
- Regulatory exposure increases linearly with productization (GDPR Art. 28 processors vs Art. 26 joint controllers)

**Run** the `scripts/data_asset_valuator.py` section below with corpus characteristics to get strategic value score + productization paths + risk-adjusted value.

See the `references/customer_data_as_asset.md` section below for the valuation framework, M&A diligence prep checklist, and contractual constraint audit pattern.

### 4. Data Team Org Evolution

**The wrong question:** "Should we hire a data scientist?"
**The right question:** "What’s the next decision we can’t make because we lack data, and what role unblocks that?"

Stage-to-role map (B2B SaaS baseline):

| Stage | First hire | Then | Then |
|---|---|---|---|
| Pre-seed / seed | Founder-as-analyst (SQL + spreadsheets) | — | — |
| Series A (Series A) | Analyst | Analytics engineer (dbt) | — |
| Series B | Data engineer | Senior analyst (embedded in GTM) | Data PM (if 3+ teams need data) |
| Growth | Manager of analytics | ML engineer (if model is core) | Head of Data |
| Late-stage | Head of Data → CDO | Specialized: BI, MLE, DPO | Federated owners per domain (mesh) |

**Centralize-vs-embed trigger:** when 3+ functional areas (sales, marketing, product, ops, CS) need bespoke data weekly, the central team becomes the bottleneck. Move to hub-and-spoke (central platform + embedded analysts) before that becomes a hiring crisis.

See the `references/data_team_org_evolution.md` section below.

## Workflows

### Workflow 1: AI Training Decision (1 hour)
**Goal:** Decide whether a specific data source can train a specific use case.

```bash
# 1. Build sources.json with one entry per data source
# 2. Run the audit
python3 the `scripts/ai_training_data_audit.py` section below sources.json
# 3. For each MITIGATE: assign owner + remediation
# 4. For each NO-GO: document the kill reason for the legal log
# 5. Cross-check with cs-general-counsel-advisor on top-3 mitigation items
# 6. Log via /c-level-agents:decide
```

### Workflow 2: Architecture Decision (1 day)
**Goal:** Pick warehouse / lakehouse / mesh and the build-vs-buy split for the next 12 months.

```bash
python3 the `scripts/data_product_strategy_picker.py` section below profile.json
# Cross-check with cs-cto-advisor on engineering capacity
# Cross-check with cs-cfo-advisor on 3-year TCO
# Log via /c-level-agents:decide; consider /c-level-agents:freeze 90 if signing a multi-year SaaS contract
```

### Workflow 3: Data Asset Valuation for M&A Prep (3 days)
**Goal:** Value the data corpus and prepare for due diligence.

1. Inventory the corpus: size, freshness, exclusivity, customer overlap, contractual restrictions
2. Run the `scripts/data_asset_valuator.py` section below
3. Run the M&A diligence prep checklist in `customer_data_as_asset.md`
4. Surface contractual carve-outs to cs-general-counsel-advisor for re-papering plan
5. Decide productization path (benchmark report / embedding endpoint / direct license)
6. Log via /c-level-agents:decide

### Workflow 4: Data Team Roadmap (1 week)
**Goal:** Build the next 18 months of data hires aligned to business decisions.

1. List the top 5 decisions the business can’t make today due to missing data or analysis
2. Map each decision to the role that unblocks it
3. Sequence hires (one role at a time, ramp before next)
4. Cross-check with cs-chro-advisor on comp bands and leveling
5. Identify the centralize-vs-embed trigger date

## Output Standards (when invoked via cs-cdo-advisor)

```
**Bottom Line:** [one sentence — decision and rationale]
**The Decision:** [one of the 4 framings]
**The Evidence:** [numbers, not adjectives]
**How to Act:** [3 concrete next steps]
**Your Decision:** [the call only the founder can make]
```

## Adjacent Skills

- `c-level-advisor/skills/cto-advisor/` — architecture capacity, scaling cliffs
- `c-level-advisor/skills/ciso-advisor/` — data security, threat modeling for productized data
- `c-level-advisor/skills/general-counsel-advisor/` — contractual constraints, DPA, training-data rights
- `c-level-advisor/skills/cfo-advisor/` — build-vs-buy TCO, M&A valuation math
- `c-level-advisor/skills/chro-advisor/` — data team hiring, leveling, comp
- `engineering/skills/database-designer/` — tactical schema design
- `engineering/skills/rag-architect/` — tactical AI/RAG implementation
- `engineering/llm-cost-optimizer/` — model cost management

## References

- the `references/ai_training_data_rights.md` section below — The training-rights matrix + GDPR Art. 6 / EU AI Act decision tree
- the `references/data_product_strategy.md` section below — Warehouse / lakehouse / mesh kill criteria + build-vs-buy decision tree
- the `references/customer_data_as_asset.md` section below — Valuation framework + M&A diligence prep + productization paths
- the `references/data_team_org_evolution.md` section below — Stage-to-role map + centralize-vs-embed trigger

---

**Version:** 1.0.0
**Status:** Production Ready
**Disclaimer:** Decisions touching training data rights, data productization, or M&A data diligence should involve qualified counsel. This skill surfaces decisions and tradeoffs — it does not replace legal review.

## references/ai_training_data_rights.md (inlined)

# AI Training Data Rights — The Decision: "Can we train on this data?"

This reference answers exactly one decision per data source: **may we use this for AI training, and for which use case?** It does so by combining three independent dimensions into a verdict.

Pair with `scripts/ai_training_data_audit.py` for automation. **Not legal advice.**

## The Three Dimensions

### Dimension 1: Origin

Where did this data come from, and what consent flow accompanied it?

| Origin | Strength | Notes |
|---|---|---|
| `1st-party-explicit-opt-in` | Strongest | User saw a notice for THIS purpose and clicked agree. GDPR Art. 6(1)(a). |
| `1st-party-tos-only` | Weak | Bundled TOS doesn't satisfy GDPR Art. 6 for materially different purposes (training). |
| `partner-licensed` | Depends | Only as strong as the partner's original consent flow + your license scope. |
| `scraped` | Insufficient | No lawful basis under GDPR Art. 6; potentially Computer Fraud and Abuse Act / copyright exposure. |
| `synthetic` | Strong | But synthetic data inherits risks from its seed source if any. |

### Dimension 2: Data Class

What's in the data?

| Class | Implication |
|---|---|
| `anonymous-aggregate` | Safest. K-anonymity ≥ 5 maintained. |
| `behavioral` | Usually safe with proper consent. Watch for re-identification. |
| `pii` | Highest scrutiny. Requires lawful basis + deletion-on-request handling. |
| `third-party-content` | User-uploaded files, snippets, transcripts that include external content. Copyright + DMCA exposure. |
| `regulated` | PHI, PCI, COPPA-children data, biometrics. Framework-specific consent required. |

### Dimension 3: Use Case

What are you doing with it?

| Use case | Risk profile |
|---|---|
| `in-product-personalization` | Lowest risk; recommended within-product. Performance of contract often covers this. |
| `fine-tune-our-model` | Medium risk. Specific opt-in usually needed for non-anonymous classes. |
| `train-foundation-model` | High risk. Re-identification + memorization concerns; almost never permissible for PII without specific consent. |
| `external-sharing` | Highest risk. Recipient becomes a data controller (GDPR Art. 26 / 28 analysis required). |

## The Verdict Matrix (excerpt — full logic in audit tool)

| Origin × Class × Use Case | Verdict |
|---|---|
| `scraped` × any × any | NO-GO (no exceptions for training) |
| `1st-party-tos-only` × `pii` × `fine-tune-our-model` | NO-GO (TOS insufficient for material purpose change) |
| `1st-party-explicit-opt-in` × `pii` × `in-product-personalization` | GO (strongest position) |
| `1st-party-tos-only` × `behavioral` × `fine-tune-our-model` | GO (with DPIA + deletion handling) |
| `partner-licensed` × `anonymous-aggregate` × `train-foundation-model` | GO (with license-scope review) |
| `synthetic` × `anonymous-aggregate` × `train-foundation-model` | GO (with provenance log) |
| any × `regulated` × `train-foundation-model` | NO-GO (framework prohibits raw use) |

Run `python scripts/ai_training_data_audit.py` for the full matrix applied to your sources.

## GDPR Art. 6 Lawful Basis Decision Tree (EU residents only)

If any EU resident data flows, GDPR applies. Pick exactly one lawful basis per purpose:

1. **Art. 6(1)(a) Consent.** The user said yes to THIS specific purpose. Most defensible. Must be granular, freely given, revocable.
2. **Art. 6(1)(b) Performance of contract.** Processing is necessary to deliver the service the user purchased. Works for in-product personalization within reasonable expectations.
3. **Art. 6(1)(c) Legal obligation.** You're required by law. Rare for training data.
4. **Art. 6(1)(d) Vital interests.** Life or death. Practically never applies to AI training.
5. **Art. 6(1)(e) Public interest.** Government / public mission. Rarely applies to private companies.
6. **Art. 6(1)(f) Legitimate interest.** Balancing test: your interest vs the user's rights. Requires Legitimate Interest Assessment (LIA). Defensible for fraud detection, security; weak for personalization beyond user expectations.

**Practical takeaway:** For training data outside in-product personalization, default to Art. 6(1)(a) explicit consent. Art. 6(1)(f) is increasingly disfavored by EU regulators for AI training (see EDPB Opinion 28/2024).

## EU AI Act High-Risk Triggers

The EU AI Act (high-risk obligations from 2 Dec 2027 for Annex III systems, per the 2026 AI Omnibus) imposes additional data governance requirements for high-risk AI systems. You are high-risk if your AI is used for:

- Biometric identification (other than verification)
- Critical infrastructure management
- Education access / scoring
- Employment / worker management (including hiring algorithms)
- Access to essential services (credit, insurance, public benefits)
- Law enforcement
- Migration / border control
- Administration of justice

If you are high-risk, **Art. 10 (data governance)** requires:
- Training-data quality criteria (representativeness, accuracy, completeness)
- Bias examination + mitigation
- Provenance documentation per source
- Pre-deployment conformity assessment

If you're low-risk (most B2B SaaS), the heavy obligations are GDPR-side, not AI-Act-side. But you still need provenance logs for Art. 53 (general-purpose models).

## US State Patchwork

| Law | What it covers |
|---|---|
| California CCPA / CPRA | Right to know, delete, opt-out of sale (incl. some training scenarios) |
| Colorado SB 26-189 (effective 1 Jan 2027) | Notice, adverse-outcome explanation, data correction and human review for AI in consequential consumer decisions (the impact-assessment duty of SB 24-205 was dropped) |
| New York City Local Law 144 | Bias audit required for AI in hiring (NYC employers) |
| Illinois BIPA | Biometric data requires explicit written consent |
| Texas TCPA | Capture-of-biometric-identifier rules |
| Washington My Health My Data Act | Consumer health data including inference |

## Practical Decision Pattern

For every new AI training initiative:

1. **List the data sources you plan to use** (be exhaustive — including "internal" ones)
2. **Tag each with origin × class × use case**
3. **Run `ai_training_data_audit.py`**
4. **For NO-GO:** Document the kill reason in the legal log. Either drop the source or change the use case.
5. **For MITIGATE:** Assign owner + remediation. Block training until complete.
6. **For GO:** Document the lawful basis and maintain the provenance log.
7. **Cross-check with cs-general-counsel-advisor** on top-3 mitigation items.
8. **Cross-check with cs-ciso-advisor** on data flow security.
9. **Log the decision via `/c-level-agents:decide`.**

## When This Reference Doesn't Help

- **Building synthetic data pipelines.** The synthetic data origin tag covers strategy, not generation; talk to engineering.
- **Differential privacy implementations.** Engineering territory. See `engineering/database-designer/` for guidance.
- **EU AI Act conformity assessments.** Requires a specialist; this reference identifies the trigger, not the remediation.
- **Class actions / litigation defense.** Outside counsel territory; this reference is preventive.

---

**Source authorities (non-exhaustive):**
- GDPR (Regulation (EU) 2016/679)
- EU AI Act (Regulation (EU) 2024/1689)
- EDPB Opinion 28/2024 on processing of personal data in AI models
- CCPA / CPRA (California Civil Code § 1798.100 et seq.)
- hiQ Labs, Inc. v. LinkedIn Corp., 938 F.3d 985 (9th Cir. 2019)
- NYT Co. v. OpenAI (filing, 2024, ongoing)
- Authors Guild v. Google, 804 F.3d 202 (2d Cir. 2015)

## references/customer_data_as_asset.md (inlined)

# Customer Data as Asset — The Decision: "What is our customer data worth, and can we productize it?"

This reference answers exactly one decision: **at Series B+, when customer data is no longer operational but strategic, how do we value it, monetize it, and survive M&A diligence?**

Pair with `scripts/data_asset_valuator.py` for automation.

## The Shift: Operational → Strategic Asset

In seed and Series A, customer data is operational: it powers the product. Starting around Series B (especially in B2B SaaS), data accumulates into something else — an asset with strategic value independent of the product's primary use.

Symptoms that the shift has happened:
- An acquirer asks about data corpus in their LOI
- A partner asks to license anonymized data for benchmarking
- A customer demands a contractual carve-out preventing data use beyond their own service
- The board asks "what are we doing with the data?"

When these surface, you need a CDO answer, not a CTO answer.

## The Valuation Framework — Five Components

Strategic value (composite score 0-10) is the product of five components:

### 1. Exclusivity
**Is the data uniquely yours, or is it available elsewhere?**

| Level | Definition |
|---|---|
| `none` | Same data is in public sources (web scrapes, public records) |
| `low` | Commercially available from data brokers (e.g., LinkedIn / ZoomInfo data) |
| `medium` | Available only via specific platforms (e.g., Stripe transaction data, Slack messages) |
| `high` | No public or commercial equivalent (e.g., your unique customer cohort's workflow behavior) |

**Default for B2B SaaS:** medium-to-high. The combination of customer cohort + your specific product usage is usually exclusive.

### 2. Freshness
**How current is the data?**

Real-time > near-real-time > daily batch > weekly batch. Predictive value decays roughly exponentially with staleness.

### 3. Cohort Breadth
**How many customers does the corpus span?**

Below 50 customers: insufficient cohort for benchmarks. 50–200: marginally productizable. 200–500: solid. 500+: strong.

**Cohort breadth is highly correlated with industry-specific value:** a 500-customer B2B SaaS in vertical X often has more strategic value than a 5000-customer horizontal SaaS, because the verticalized cohort is harder to replicate.

### 4. History Depth
**How many years of time-series do you have?**

1 year is anecdotal. 2–3 years shows trend. 5+ years enables cycle analysis and is increasingly rare (most startups don't survive that long).

History depth is THE thing acquirers value most — and the thing you can't manufacture later.

### 5. Real-Time Behavioral Signal
**Does the data capture intent + behavior, or just outcomes?**

Outcome data ("customer churned") is low signal. Intent + behavior data ("customer reduced usage by 40% in week 8, then opened pricing page 3 times") is high signal.

This component is implicit in the freshness + exclusivity scores in the tool.

## Moat Strength

The composite score maps to moat strength:

| Score | Moat | Defense |
|---|---|---|
| 8+ | STRONG | Replicating requires 2+ years of customer cohort acquisition |
| 5-7 | MEDIUM | Well-funded competitor with 18-24 months can match |
| 2-4 | WEAK | Some unique signal but largely replicable |
| 0-1 | NONE | Same data is freely available |

## M&A Multiplier

Acquirers (especially strategic ones, not financial) pay a multiplier on data-as-asset deals.

| Moat | Multiplier (ARR uplift) |
|---|---|
| STRONG | 1.4x – 1.7x |
| MEDIUM | 1.15x – 1.35x |
| WEAK | 1.0x – 1.1x |
| NONE | 1.0x |

**These multipliers compound with normal SaaS multiples.** A $10M ARR B2B SaaS valued at 8x ARR ($80M) with a STRONG data moat might fetch $112M-$136M in a strategic acquisition where the buyer values the cohort.

**Discounts:**
- High MSA carve-out rate (>25% of customers): -15%
- Moderate carve-out rate (10-25%): -5%
- Failed anonymization audit (re-identification risk): -10%
- Regulated data without specific consent framework: -20%

## The Three Productization Paths

### Path 1: Industry Benchmark Report (lowest risk)

**What it is:** Quarterly or semi-annual report of anonymized aggregates ("80% of B2B sales teams have >5 stalled deals in their pipeline at any time").

**Revenue potential:** Low ($50K-$500K/yr). Often given away to drive credibility / leads rather than sold.

**Why start here:**
- Lowest legal risk (anonymous aggregates, no individual data leaves)
- Highest credibility lift (your brand becomes the "definitive source" for the category)
- Tests appetite without committing to product
- Lowest customer-trust cost (customers like seeing aggregate insights)

**Prerequisites:**
- Anonymization audit confirming k-anonymity ≥ 5 in all published cells
- Opt-out flow for customers who don't want their (anonymized) data included
- Quarterly review cadence

### Path 2: Anonymized Embedding Endpoint (medium risk)

**What it is:** API that returns anonymized embeddings of your data corpus, usable by your customers (or by you) for AI features.

**Revenue potential:** Medium ($500K-$3M/yr) as a platform feature or paid add-on.

**Why medium risk:**
- Embeddings can leak training data via inversion attacks (mitigated by differential privacy)
- 47/380 customer carve-outs would block the endpoint from including their data
- Re-identification of a single customer in the corpus risks contractual + reputational damage

**Prerequisites:**
- Anonymization + memorization testing
- DPA addendum covering training-data flow
- Differential privacy on the embedding pipeline (epsilon ≤ 1.0 recommended)
- Pilot with 3 design-partner customers under explicit opt-in before broad release

### Path 3: Direct Data Licensing (highest risk)

**What it is:** Selling access to the data corpus (or derivatives) to AI labs, data brokers, or industry players.

**Revenue potential:** High ($2M-$20M/yr at scale).

**Why high risk:**
- Customer trust impact: even with proper anonymization, customers often perceive this as "selling our data"
- Requires re-papering or excluding any MSA carve-out customers
- Requires GDPR Art. 26 joint-controller analysis if EU customers are present
- Regulator scrutiny increases (e.g., FTC has signaled interest in B2B-to-AI-lab data flows in 2024-2025)

**Prerequisites (in order):**
1. Customer-trust impact assessment (CEO + Head of CS sign-off)
2. Re-paper carve-out customers OR build carve-out-excluded dataset
3. Engage data broker counsel (specialist)
4. Customer communications plan (proactive, not reactive)
5. Differential privacy on the licensed product
6. Audit clauses in the licensing contract

## M&A Diligence Prep Checklist

Acquirers will dig deep on data assets. Be ready before the LOI.

**6 months before any M&A discussion, complete:**

- [ ] Inventory of all customer data with: origin, consent flow, contractual restrictions, retention policy
- [ ] MSA carve-out audit: which customers have which restrictions; reconciliation list
- [ ] Anonymization audit: k-anonymity, re-identification risk assessment
- [ ] DPA inventory: which customers have DPAs, which subprocessors are listed, gaps
- [ ] Training-data provenance log: every model in production has documented source data
- [ ] Right-to-erasure handling: documented process for honoring GDPR Art. 17 / state law equivalents
- [ ] Cross-border data flow inventory: which EU residents' data is processed, which US states, which countries
- [ ] Vendor / subprocessor list current and reconciled with customer-facing list
- [ ] Data breach history: documented, even minor incidents
- [ ] Litigation / regulatory inquiries: documented

**Common findings that tank deals:**
- "We've been training on X without a clear lawful basis" → acquirer requires indemnity carve-out or retrains
- "We don't have a documented anonymization process" → 10-20% multiplier discount
- "30% of customers have carve-outs we can't easily reconcile" → productization-as-thesis collapses
- "Our DPA list and our customer-facing DPA list don't match" → governance red flag

## Contractual Constraint Audit (run quarterly)

Many startups don't realize their MSA template has been updated 3 times in 5 years, and earlier customers signed earlier versions. The carve-out rate often exceeds expectations.

**Quarterly audit:**

1. Pull every executed customer MSA from CLM (or DocuSign / Ironclad)
2. Search for: "data use", "training", "AI", "machine learning", "aggregate", "anonymized", "license back"
3. Categorize each customer:
   - `clear` — no carve-out, standard rights
   - `carve-out-aggregate-only` — can use only as anonymized aggregates
   - `carve-out-no-training` — can use operationally but not for AI training
   - `carve-out-blocked` — cannot use beyond own service
4. Compute carve-out rates
5. For each carve-out type, decide: re-paper at renewal? Live with the constraint? Build carve-out-excluded dataset?

## Customer Trust Considerations

The legal feasibility of productization is necessary but not sufficient. Customer trust impact is often the binding constraint.

**Signs the trust cost will exceed the revenue:**
- Customer NPS is below 30
- Recent press cycle on "Big Tech data abuses" in your category
- A vocal customer or two raised data concerns publicly
- Your sales team uses "we don't share your data" as a competitive differentiator

**If any of these are true:** delay productization 12-18 months and address trust first.

## When This Reference Doesn't Help

- **Tactical anonymization implementation.** See engineering / privacy-engineering resources.
- **Specific DPA template language.** See `c-level-advisor/skills/general-counsel-advisor/`.
- **M&A negotiation strategy.** See `c-level-advisor/skills/ma-playbook/`.
- **GDPR compliance program.** See the `gdpr-dsgvo-expert` skill.

This reference is about strategic valuation and productization decisions. Tactical execution lives elsewhere.

---

**Source authorities (non-exhaustive):**
- GDPR Articles 26 (joint controllers), 28 (processors), 35 (DPIA), 17 (right to erasure)
- EDPB Guidelines on data subject rights
- US state data broker registration laws (CA, VT, OR)
- FTC enforcement actions on data licensing (e.g., FTC v. Avast, 2024)
- Dwork, Cynthia — "Differential Privacy" (2006)

## references/data_product_strategy.md (inlined)

# Data Product Strategy — The Decision: "Warehouse, lakehouse, or mesh — and what do we build vs buy?"

This reference answers exactly one decision: **what is the right data platform for our stage, and which components do we build ourselves?** It is stage-driven, not technology-trend-driven.

Pair with `scripts/data_product_strategy_picker.py` for automation.

## The Three Architectures

### Warehouse Only

**What it is:** A single SQL-accessible data store (Snowflake / BigQuery / Redshift / Postgres + dbt). All transformations happen in-warehouse.

**Use when:**
- ≤5 distinct data consumers (people/teams who query data weekly)
- <2TB of data
- No ML/AI use cases in production
- Reporting + dashboards are 90%+ of use cases

**Kill criteria (stop using warehouse-only when):**
- A data consumer needs unstructured data (logs, images, audio) → can't ingest cleanly
- ML model in production needs feature pipelines → warehouse-only is rigid
- 5+ consumers means hub-and-spoke ownership becomes the bottleneck

**Failure mode:** Treating it as forever. Many companies sit on warehouse-only for 2 years past viability because migration feels expensive.

### Lakehouse

**What it is:** Warehouse + object storage (S3/GCS/Azure Blob) with a table format like Apache Iceberg, Delta Lake, or Hudi. Single substrate for SQL analytics, ML training data, and unstructured ingestion.

Implementations: Databricks (Delta), Snowflake with Iceberg, AWS Redshift with Spectrum, BigQuery with BigLake.

**Use when:**
- 5–25 distinct data consumers
- 2TB–1PB data
- 1–3 ML models in production OR planning to be in 12 months
- Mixed structured + unstructured data
- Team has engineering capacity to maintain ingestion + transformation pipelines

**Kill criteria:**
- 25+ consumers AND federated ownership culture → time to consider mesh
- ML workloads disappear AND data shrinks below 2TB → simplify back to warehouse
- Vendor lock-in becomes intolerable → table formats (Iceberg) mitigate this; lakehouse vendor swaps remain expensive

**Failure mode:** Adopting before needed. Lakehouse architecture has 2–3x the operational complexity of pure warehouse. If you have 4 consumers and no ML, it's premature.

### Data Mesh

**What it is:** Federated data product ownership. Domain teams own their data products end-to-end (ingest → modeling → serving → SLAs). Central platform team provides the infrastructure substrate but does not produce data products.

Coined by Zhamak Dehghani (Thoughtworks); productionized at Netflix, Zalando, JP Morgan.

**Use when:**
- 25+ distinct data consumers across 4+ domains
- Federated ownership culture **already exists** in the org (you can't bolt it on)
- Central data team is a bottleneck for 50%+ of work
- Stage: growth or late-stage (Series C+)

**Kill criteria (mesh failure modes):**
- After 6 months: producing teams haven't adopted ownership → revert to hub-and-spoke
- Platform team still doing 50%+ of data product work → platform isn't truly self-serve
- Domain teams complain about onboarding → too much friction for "do it yourself"
- Cross-domain analytics has degraded vs warehouse era → integration layer missing

**Failure mode:** Mesh-without-culture. Companies adopt the architecture before the operating model. Result: distributed warehouses with no governance, worse than starting point.

## The Build-vs-Buy Decision Tree

For each platform layer, the question isn't "can we build it?" — it's "is it our IP, and does building it create a moat?"

### Storage / Warehouse

**Always BUY.** Snowflake, BigQuery, Databricks, Redshift, Postgres-with-Citus. Storage is commodity. Building distributed storage is a 50-engineer-year investment with zero business return unless you ARE a data infra company.

**Only build if:** You're a database company.

### ELT / Ingest

**Almost always BUY.** Fivetran, Airbyte, Stitch, Meltano. The connector maintenance burden (200+ source APIs, all changing constantly) is unjustifiable for any non-data-infra company.

**Only build if:** Source isn't supported by any vendor AND is business-critical AND you'll contribute the connector upstream so you're not maintaining a fork forever.

### Modeling / Transformations

**Always BUILD.** dbt is the de facto standard (open source). Your domain logic encoded in dbt models IS your data IP. No vendor can supply your domain understanding.

**Variants to evaluate:**
- dbt Core (open source) → free, self-hosted, requires orchestration (Airflow/Dagster/Prefect)
- dbt Cloud → managed, expensive at scale, simpler ops
- SQLMesh → newer, claims better state management
- Coalesce → visual SQL, expensive

### BI / Dashboards

**Almost always BUY.** Metabase (cheap, OSS option), Looker (enterprise, semantic layer), Mode (analyst-friendly + SQL), Hex (notebooks + dashboards), Tableau (legacy strong), Sigma (spreadsheet UX).

**Build only if:** You're shipping embedded analytics as a customer-facing feature (then evaluate Cube.dev, Embeddable, or build on Apache Superset).

**Embedded analytics is a real build-vs-buy:** for B2B SaaS shipping dashboards to customers, the choice between embedding a vendor (Cube + custom UI) vs full custom (Superset + heavy frontend) is significant. Buy-with-customization usually wins until 100K+ customer-tenants.

### Feature Store

**DEFER until you have 3+ ML models in production.**

**Then:** Tecton (managed, expensive, mature) or Hopsworks (alternative) for BUY; Feast (open source, lighter) for BUILD-on-OSS.

**Why defer:** Feature stores solve feature reuse + governance. With 1 model, you have 0 features-to-reuse. The operational overhead of a feature store exceeds the value below ~3 models sharing features.

### ML Platform

**DEFER until you have 5+ ML models in production.**

**Then:** Databricks ML, Vertex AI (Google), SageMaker (AWS), or Azure ML.

**Why defer:** ML platforms wrap experiment tracking, model registry, deployment, monitoring. Below 5 models with active retraining, scheduled training jobs + MLflow / W&B + simple K8s deployment is sufficient.

## Operational Maturity Layers (independent of architecture)

These apply regardless of warehouse / lakehouse / mesh choice:

1. **Data quality monitoring.** dbt tests, Great Expectations, Monte Carlo. Start at any scale.
2. **Lineage tracking.** dbt auto-generates lineage; OpenLineage / DataHub / Atlan for cross-tool. Start at 50+ models.
3. **Catalog + discovery.** DataHub, Atlan, Castor, Selectstar. Start at 100+ tables consumed by 10+ people.
4. **Access control + governance.** Snowflake/BigQuery native RBAC; Immuta / Privacera for policy abstraction. Start when you have regulated data or > 50 consumers.

## Sequencing Pattern (12-month plan)

A typical Series A → Series B sequencing:

| Quarter | Focus | Deliverable |
|---|---|---|
| Q1 | Foundation | Centralized ELT (buy); dbt for top-5 marts (build); 5 data quality tests |
| Q2 | Self-serve BI | Roll out BI tool; semantic layer in dbt or LookML; train 3 functional teams |
| Q3 | First ML use case OR embedded analysts | Either feature store for top-1 ML model OR embed 1 analyst per major function |
| Q4 | Evaluate and decide | Re-run picker; decide on Q1-next-year architecture changes |

## Anti-Patterns

- **Adopting a vendor before knowing the use case.** "We bought Snowflake but we're 80% on Postgres still." → vendor first, problem second.
- **Building "platform" before having customers (consumers).** Internal data platform team with no users is shelfware.
- **Treating data mesh as an architecture choice.** It's an operating model choice; the architecture is a consequence.
- **Splitting warehouse spend across 3 vendors.** Multi-cloud data is a 3x cost increase with no benefit until you're at Series D+.
- **Hiring data scientists before analysts.** Data scientists need clean data + clear questions. Build the analyst + analytics-engineer layer first.

## When This Reference Doesn't Help

- **Schema design.** See `engineering/database-designer/`.
- **Query optimization.** See `engineering/sql-database-assistant/`.
- **Observability for data pipelines.** See `engineering/observability-designer/`.
- **RAG architecture.** See `engineering/rag-architect/`.

This reference picks the architecture and the build-vs-buy. Tactical implementation is a separate skill family.

---

**Source authorities:**
- Dehghani, Zhamak — "Data Mesh: Delivering Data-Driven Value at Scale" (O'Reilly, 2022)
- Databricks Lakehouse paper, 2021
- Apache Iceberg, Delta Lake, Apache Hudi specifications
- dbt Labs Analytics Engineering Guide

## references/data_team_org_evolution.md (inlined)

# Data Team Org Evolution — The Decision: "What data role do we hire next, and when do we centralize vs embed?"

This reference answers exactly one decision: **for our stage and business decisions we can't currently make, what is the next role to add — and at what point do we centralize vs embed?**

## The Wrong Question

> "Should we hire a data scientist?"

This is the wrong question. Most data scientists hired by Series A startups are unable to deliver value because:
- The data isn't clean enough for modeling
- There's no infrastructure to deploy a model
- The "model" the founder imagines is actually a SQL query

## The Right Question

> "What's the next decision we can't make because we lack data, and what role unblocks that?"

This shifts hiring from role-taxonomy to decision-unblocking. The data org grows in response to specific decision gaps.

## The Five Stages

### Stage 1: Pre-seed / Seed
**Team size:** 1-15 people. **Data team:** 0.

**Reality:** Founder is the analyst. SQL + spreadsheets are sufficient.

**Don't hire:** Data engineer, data scientist, head of data. They will have nothing to do because the questions aren't crisp enough yet.

**Tooling:** Postgres / production DB direct read access. Metabase Free or Looker Studio. Google Sheets.

**When to move to stage 2:** Founder is spending >20% of their week on data work AND it's preventing them from doing CEO work.

### Stage 2: Series A
**Team size:** 15-50 people. **Data team:** 1-3.

**First hire: Analyst (NOT data engineer, NOT data scientist).**

Why: at this stage, 80% of the value is in clean reports, dashboards, and quick ad-hoc analyses. An analyst delivers all of this. A data engineer wants to build infrastructure that's premature; a data scientist wants to build models that don't have ROI yet.

Profile: 2-4 years experience, strong SQL, BI tool fluency, comfortable with ambiguity, can talk to non-data people.

**Second hire: Analytics engineer (dbt practitioner).**

Why: after the first analyst, the most acute pain is "dashboards are out of sync because everyone defines 'active customer' differently." Analytics engineer brings discipline (dbt models, semantic layer) and turns the analyst's work into reusable infrastructure.

Profile: SQL fluency + software engineering practices (PRs, tests, version control), dbt experience preferred but not required.

**Don't hire yet:** Data engineer, data scientist, head of data, data PM.

**When to move to stage 3:** 3+ functional teams are requesting bespoke analyses weekly, AND your first ML use case has a clear ROI.

### Stage 3: Series B
**Team size:** 50-200. **Data team:** 4-8.

**Third hire: Data engineer.**

Why: ingest pipelines are now business-critical. Salesforce → warehouse, Stripe → warehouse, product events → warehouse. Reliability matters. The analytics engineer cannot maintain this AND ship dbt models.

Profile: Python + SQL + understanding of streaming vs batch tradeoffs, experience with Fivetran/Airbyte or similar.

**Fourth hire: Senior analyst (embedded in GTM, often Sales/Marketing).**

Why: GTM is where data ROI is most measurable. An analyst embedded in the sales org (or reporting dotted-line to CRO) closes the gap between data team and revenue org.

**Fifth hire (conditional): Data PM.**

When: 3+ functional teams need data and the data team has ≥4 people. The data PM owns the roadmap, intake, and SLA negotiations. Without this, the team flips into reactive mode and never builds platform.

**Conditional: Data scientist / ML engineer.**

Hire only when:
- You have at least 1 model in production OR a strong hypothesis with ROI math
- Data engineer is in place (so data scientist isn't blocked on infrastructure)
- Eng leadership signs on for productionizing models (not just notebooks)

**When to move to stage 4:** Central data team is the bottleneck for >50% of GTM data requests, OR you're hiring data people every quarter and they all report to one manager.

### Stage 4: Growth (Series C / pre-IPO)
**Team size:** 200-1000. **Data team:** 8-30.

**Sixth hire: Manager of Analytics (people manager).**

Why: at 5-8 reports, the original analytics lead can no longer code AND manage. Split into managers + senior ICs.

**Seventh hire: ML engineer (production-grade).**

When: 1+ model in production, 2-3 more planned. ML engineer owns deployment, monitoring, retraining infrastructure. Different person from data scientist (who owns model invention).

**Eighth hire: Head of Data.**

Triggers:
- Data team is 10+ people
- Data team has its own strategy independent of company strategy (problematic if no one owns the reconciliation)
- Founder/CTO is no longer the right escalation for data decisions
- Compliance / governance becomes board-level concern

The Head of Data owns data strategy, hires/fires, and is the cross-functional executive for all data + AI.

**Centralize vs Embed decision:**

By Series C, the centralize-vs-embed tension is acute. Two patterns work:

**Hub-and-spoke (most common, recommended):**
- Central data platform team owns infrastructure, governance, semantic layer
- Embedded analysts in 3-5 major functional teams (Sales, Marketing, Product, CS, Finance)
- Embedded analysts have solid-line to function leader, dotted-line to Head of Data
- Tools, standards, dbt models are central; questions and SLAs are local

**Federated (data mesh — only if culture supports):**
- Each domain team owns their data products end-to-end
- Central platform team provides infrastructure substrate, not data products
- Requires high data culture maturity; failure mode is mesh-without-culture

Hub-and-spoke handles 95% of Series C companies. Mesh fits when you're 1000+ people with strong domain ownership culture (Netflix, Zalando, JP Morgan scale).

**When to move to stage 5:** Series D / late-stage growth, 50+ data team members, multiple domains with their own data leadership.

### Stage 5: Late-stage (Series D+, post-IPO)
**Team size:** 1000+. **Data team:** 30-200+.

**CDO promotion / hire.**

Triggers:
- Data is in the company's strategic narrative (board deck, investor calls)
- Data has its own P&L (productized data, monetization)
- Multiple regulatory regimes apply (GDPR + CCPA + HIPAA + EU AI Act)
- Head of Data is escalating data-strategy questions to CTO and it's not landing right

Profile:
- Has run a data org at $100M+ ARR scale
- Comfortable with board reporting
- Strategic, not just technical
- Strong on data governance + AI policy (post-2024 AI Act and similar requirements)

**Federated CDO model (late-stage):**

At thousands-of-people scale, the CDO often runs:
- Central platform team (engineering)
- Central governance team (privacy, compliance, AI policy)
- Federated data leaders embedded per business unit
- Data product leaders for any productized data

## Specific Roles Defined

Because founders confuse these:

| Role | Owns | Does NOT own |
|---|---|---|
| Analyst | Ad-hoc analyses, dashboards, business questions | Pipeline reliability, model deployment |
| Analytics engineer | dbt models, semantic layer, data quality tests | Ingest pipelines, ML, infrastructure |
| Data engineer | Ingest pipelines (Fivetran/Airbyte/custom), warehouse infra, streaming | Modeling logic, dashboards, ML models |
| Data scientist | Model invention, experimentation, statistical analysis | Production deployment, monitoring |
| ML engineer | Production model deployment, monitoring, retraining infra | Model invention |
| Data PM | Data team roadmap, intake, prioritization, stakeholder mgmt | IC delivery work |
| Data PM (productized data) | Data products sold to customers | Internal-only data work |
| Head of Data | Data strategy, hiring, budget, exec representation | Day-to-day IC work |
| CDO | Data + AI strategy at board level, governance, P&L (where applicable) | Day-to-day execution |

## The Centralize-vs-Embed Trigger

The decision is not "centralize or embed" — it's "when do you transition from one to the other?"

**Centralized (everyone reports to one data leader):** works up to ~5 data people serving ≤5 functional teams.

**Hub-and-spoke (central platform + embedded analysts):** works from 5-30 data people serving 5-15 functional teams.

**Federated (each domain owns):** works at 30+ data people across 15+ functional teams WITH strong data culture.

**The trigger to move from centralized to hub-and-spoke:** when 3+ functional teams complain that the central team doesn't understand their domain, AND when the central team's intake queue exceeds 4 weeks of lead time.

**The trigger to move from hub-and-spoke to federated (data mesh):** when domain teams have data leaders, are already running their own data SLAs, and would rather not depend on central platform for product launches. This is rare and usually arrives at thousands-of-people scale.

## Anti-Patterns

- **Hiring a data scientist as first data hire.** They will spend 6 months unable to deliver because data isn't clean.
- **Hiring a "head of data" at Series A.** Nothing for them to manage.
- **Hiring multiple analysts before adding analytics engineer.** Dashboards multiply; consistency vanishes.
- **Building a data platform with no users.** Internal platform team with no customers is shelfware.
- **Hiring an ML engineer before a data engineer.** ML engineer cannot deploy models if data pipelines are broken.
- **Promoting an analyst to "Head of Data" without people-management experience.** Most analysts are great ICs; people management is a different skill.

## When This Reference Doesn't Help

- **Comp benchmarking.** See the `scripts/comp_benchmarker.py` section in the `chro-advisor` skill.
- **Leveling ladders.** See the "Career Ladders" section in the `chro-advisor` skill.
- **Specific JD templates.** Not covered here; many open-source examples exist.
- **Performance management.** Standard people management; not data-specific.

This reference is about the data team's evolution as a function of company-stage decisions, not about HR mechanics.

---

**Source observations (non-exhaustive):**
- Tristan Handy (dbt Labs) — "The Modern Data Stack: Past, Present, Future"
- Maxime Beauchemin — "The Rise of the Data Engineer" (2017), "The Downfall of the Data Engineer" (2017)
- Erik Bernhardsson — "The Modern Data Experience" (2022)
- Lauren Balik — "Modern Data Stack writings"
- Direct observations from 50+ B2B SaaS data org evolutions, 2020-2026

## scripts/ai_training_data_audit.py (inlined — save as ai_training_data_audit.py to run)

```python
#!/usr/bin/env python3
"""ai_training_data_audit.py — Audit data sources for AI training eligibility.

Stdlib-only. Audits each data source on 3 dimensions:
  - Origin (1st-party-explicit-opt-in / 1st-party-tos-only / partner-licensed / scraped / synthetic)
  - Data class (anonymous-aggregate / behavioral / pii / third-party-content / regulated)
  - Use case (in-product-personalization / fine-tune-our-model / train-foundation-model / external-sharing)

Returns GO / MITIGATE / NO-GO per source with the specific risk and remediation.

NOT legal advice — surfaces decisions for qualified counsel.

Input schema (JSON):
{
  "sources": [
    {
      "name": "Product telemetry events",
      "origin": "1st-party-tos-only",
      "data_class": "behavioral",
      "use_case": "in-product-personalization"
    },
    ...
  ]
}

Usage:
    python ai_training_data_audit.py                       # uses embedded sample
    python ai_training_data_audit.py path/to/sources.json
    python ai_training_data_audit.py sources.json --output json
"""

import argparse
import json
import sys
from dataclasses import dataclass, asdict
from typing import Any, Dict, List, Optional, Tuple


SAMPLE: Dict[str, Any] = {
    "sources": [
        {
            "name": "Anonymous product telemetry (event aggregates)",
            "origin": "1st-party-tos-only",
            "data_class": "anonymous-aggregate",
            "use_case": "in-product-personalization",
        },
        {
            "name": "Customer support transcripts",
            "origin": "1st-party-tos-only",
            "data_class": "pii",
            "use_case": "fine-tune-our-model",
        },
        {
            "name": "Scraped LinkedIn profiles",
            "origin": "scraped",
            "data_class": "pii",
            "use_case": "fine-tune-our-model",
        },
        {
            "name": "Synthetic conversational data (LLM-generated)",
            "origin": "synthetic",
            "data_class": "third-party-content",
            "use_case": "train-foundation-model",
        },
        {
            "name": "User opt-in survey responses",
            "origin": "1st-party-explicit-opt-in",
            "data_class": "behavioral",
            "use_case": "external-sharing",
        },
        {
            "name": "Partner-licensed industry dataset",
            "origin": "partner-licensed",
            "data_class": "anonymous-aggregate",
            "use_case": "train-foundation-model",
        },
        {
            "name": "Anonymized health screening responses",
            "origin": "1st-party-explicit-opt-in",
            "data_class": "regulated",
            "use_case": "fine-tune-our-model",
        },
    ]
}


VALID_ORIGINS = {
    "1st-party-explicit-opt-in",
    "1st-party-tos-only",
    "partner-licensed",
    "scraped",
    "synthetic",
}
VALID_CLASSES = {
    "anonymous-aggregate",
    "behavioral",
    "pii",
    "third-party-content",
    "regulated",
}
VALID_USE_CASES = {
    "in-product-personalization",
    "fine-tune-our-model",
    "train-foundation-model",
    "external-sharing",
}


@dataclass
class AuditResult:
    name: str
    origin: str
    data_class: str
    use_case: str
    verdict: str           # GO | MITIGATE | NO-GO
    risk: str
    remediation: str
    citations: List[str]


# Verdict matrix: (origin, data_class, use_case) -> (verdict, risk, remediation, citations)
# Built by applying these rules in order; first match wins.
def _decide(origin: str, data_class: str, use_case: str) -> Tuple[str, str, str, List[str]]:

    # Rule 1: Scraped data is always NO-GO for training (hiQ v. LinkedIn, copyright, GDPR Art. 6).
    if origin == "scraped":
        return (
            "NO-GO",
            "Scraped data lacks lawful basis under GDPR Art. 6 (no consent, no legitimate interest "
            "balancing test); high copyright risk; hiQ v. LinkedIn left exposure for ToS-violation claims; "
            "many AI Act high-risk use cases require demonstrable provenance.",
            "Remove from training set. Either (a) procure licensed alternative from data broker, "
            "(b) replace with synthetic data, or (c) build 1st-party explicit opt-in pipeline.",
            ["GDPR Art. 6", "hiQ Labs v. LinkedIn", "EU AI Act Art. 10 (data governance)"],
        )

    # Rule 2: Regulated data (PHI, PCI, kids) requires explicit opt-in + specific compliance
    # framework; never train foundation model with raw regulated data.
    if data_class == "regulated":
        if origin == "1st-party-explicit-opt-in" and use_case in {"in-product-personalization", "fine-tune-our-model"}:
            return (
                "MITIGATE",
                "Regulated data (PHI / PCI / children) may be processed under explicit opt-in IF the "
                "framework permits (HIPAA Limited Data Set, COPPA verifiable parental consent). "
                "Fine-tuning increases re-identification risk vs in-product use.",
                "Required: (1) framework-specific consent flow, (2) DPIA/PIA on file, (3) k-anonymity "
                "≥ 5 audit before any training, (4) model output filters for regulated-content leakage, "
                "(5) DPA with any vendor in the pipeline.",
                ["HIPAA", "HITECH §13402", "COPPA", "GDPR Art. 9", "EU AI Act Annex III"],
            )
        return (
            "NO-GO",
            "Regulated data (PHI / PCI / children) cannot be used for foundation training or external "
            "sharing without specific framework authorization, and not at all without explicit opt-in.",
            "Either (a) restrict to in-product use under existing framework consent, (b) train on "
            "synthetic data modeled on the corpus, or (c) obtain new explicit opt-in covering the "
            "specific training purpose.",
            ["HIPAA", "GDPR Art. 9", "COPPA"],
        )

    # Rule 3: PII at any use case beyond in-product-personalization requires explicit opt-in,
    # specific lawful basis, AND anonymization/pseudonymization.
    if data_class == "pii":
        if use_case == "in-product-personalization":
            if origin == "1st-party-tos-only":
                return (
                    "MITIGATE",
                    "PII processing for in-product personalization can rest on GDPR Art. 6(1)(b) "
                    "(performance of contract) or 6(1)(f) (legitimate interest) IF the personalization "
                    "is reasonably expected. Train-once derived models retain risk.",
                    "Required: (1) Art. 6 lawful basis documented, (2) data minimization audit, "
                    "(3) deletion request honored for the source data even after model training "
                    "(implementation: filter-on-output OR retrain on deletion), (4) DPIA if scale > 5000 users.",
                    ["GDPR Art. 6", "GDPR Art. 17 (right to erasure)", "EDPB Guidelines on Art. 22"],
                )
            if origin == "1st-party-explicit-opt-in":
                return (
                    "GO",
                    "PII with explicit opt-in for in-product personalization is the strongest position. "
                    "Standard residual risks: opt-in revocation, deletion requests.",
                    "Maintain: (1) opt-in audit trail per user, (2) machinery to honor revocation/erasure "
                    "(filter-on-output or retrain), (3) clear notice on what model is trained.",
                    ["GDPR Art. 6(1)(a)", "GDPR Art. 17"],
                )

        # Fine-tune-our-model, train-foundation-model, external-sharing with PII
        if origin == "1st-party-explicit-opt-in":
            return (
                "MITIGATE",
                "PII for fine-tuning or beyond requires explicit opt-in covering THIS specific "
                "training purpose (not generic TOS). Risk: training-data extraction attacks, "
                "memorization, model-output leakage.",
                "Required: (1) purpose-specific opt-in (not bundled TOS), (2) differential privacy "
                "or k-anonymity audit, (3) memorization tests on the trained model, (4) DPIA, "
                "(5) DPA with infra/training vendor, (6) EU AI Act conformity assessment if "
                "high-risk use case.",
                ["GDPR Art. 6(1)(a)", "GDPR Art. 35 (DPIA)", "EU AI Act Art. 10"],
            )
        return (
            "NO-GO",
            "PII for fine-tuning or foundation training without explicit opt-in fails GDPR Art. 6. "
            "TOS-only consent is insufficient for materially different purpose.",
            "Either (a) restrict use case to in-product personalization under existing basis, "
            "(b) build explicit opt-in pipeline before training, or (c) anonymize/pseudonymize "
            "to k-anonymity ≥ 5 and re-classify as anonymous-aggregate.",
            ["GDPR Art. 6", "EDPB Opinion 28/2024"],
        )

    # Rule 4: 3rd-party content (e.g., user-uploaded files, customer support transcripts
    # quoting other systems, scraped public documents within user submissions).
    if data_class == "third-party-content":
        if origin in {"synthetic", "partner-licensed"}:
            return (
                "MITIGATE",
                "Synthetic or licensed 3rd-party-content carries content-license risk: even with a "
                "license, training a model may exceed the license scope (e.g., 'view' license vs "
                "'derivative work creation').",
                "Required: (1) license review by counsel for training-specific clauses, (2) carve-out "
                "for AI training in licensing agreement, (3) provenance log per source for AI Act compliance, "
                "(4) opt-out mechanism if license permits revocation.",
                ["NYT v. OpenAI (2024)", "EU AI Act Art. 53 (general-purpose models)"],
            )
        if origin == "1st-party-tos-only":
            return (
                "MITIGATE",
                "User-uploaded content under TOS-only license has uncertain training rights post-2024 "
                "lawsuits. Risk: copyright infringement if model output is substantially similar to "
                "training data.",
                "Required: (1) TOS explicitly grants training rights for the specific model class, "
                "(2) output similarity monitoring (de-duping / fuzzy match against training corpus), "
                "(3) opt-out mechanism in TOS update.",
                ["Authors Guild v. Google", "Andersen v. Stability AI", "NYT v. OpenAI"],
            )
        if origin == "1st-party-explicit-opt-in":
            return (
                "GO",
                "Explicit opt-in for training on user-uploaded content is the strongest position. "
                "Maintain output-similarity guardrails to catch unexpected memorization.",
                "Required: (1) opt-in audit trail, (2) revocation flow, (3) output similarity testing.",
                ["GDPR Art. 6(1)(a)"],
            )

    # Rule 5: Behavioral data — generally safer than PII, but external sharing still requires consent.
    if data_class == "behavioral":
        if use_case == "external-sharing":
            if origin == "1st-party-explicit-opt-in":
                return (
                    "GO",
                    "Behavioral data with explicit opt-in for external sharing — clean.",
                    "Maintain: (1) revocation flow, (2) anonymization audit before each external "
                    "share (k-anonymity ≥ 5), (3) recipient DPA.",
                    ["GDPR Art. 6(1)(a)"],
                )
            return (
                "MITIGATE",
                "Behavioral data without explicit opt-in for external sharing is borderline. TOS-only "
                "is weak basis; partner-licensed depends on partner's original consent flow.",
                "Required: (1) anonymization to k-anonymity ≥ 5, (2) recipient DPA with no-reidentification "
                "clause, (3) audit upstream consent if partner-licensed, (4) consider opt-in pipeline.",
                ["GDPR Art. 6", "Art. 22 (automated decision-making)"],
            )
        # Behavioral + training use cases
        if origin in {"1st-party-explicit-opt-in", "1st-party-tos-only", "partner-licensed"}:
            return (
                "GO",
                "Behavioral data from controlled origin for internal training is generally safe. "
                "Residual risk: model leakage if behavioral patterns are individually identifying.",
                "Maintain: (1) deletion handling on user request, (2) periodic memorization tests, "
                "(3) DPIA if scale > 50K users or sensitive inferences.",
                ["GDPR Art. 6", "GDPR Art. 35"],
            )

    # Rule 6: Anonymous aggregate — generally safe at all use cases.
    if data_class == "anonymous-aggregate":
        if origin == "scraped":
            # Already handled above
            pass
        return (
            "GO",
            "Anonymous aggregate data is the safest class. Residual risk: re-identification attacks "
            "if aggregate cells are small.",
            "Maintain: (1) k-anonymity ≥ 5 in all published aggregates, (2) differential privacy if "
            "shared externally, (3) provenance log for AI Act compliance.",
            ["EU AI Act Art. 10", "GDPR Recital 26"],
        )

    # Synthetic + non-3rd-party-content
    if origin == "synthetic":
        return (
            "GO",
            "Synthetic data is generally safe for training. Residual risk: synthetic data generated "
            "from a non-clean source inherits its risks.",
            "Maintain: (1) document the generation pipeline including any non-synthetic seed, "
            "(2) test for bias inherited from generator, (3) provenance log.",
            ["EU AI Act Art. 10"],
        )

    # Default conservative fallback
    return (
        "MITIGATE",
        "Configuration not matched by explicit rules — manual review required.",
        "Engage qualified data privacy counsel to assess this specific origin/class/use combination.",
        [],
    )


def audit(payload: Dict[str, Any]) -> List[AuditResult]:
    results: List[AuditResult] = []
    for src in payload.get("sources", []):
        name = src.get("name", "<unnamed>")
        origin = src.get("origin", "")
        data_class = src.get("data_class", "")
        use_case = src.get("use_case", "")

        # Validation
        errors = []
        if origin not in VALID_ORIGINS:
            errors.append(f"invalid origin '{origin}'")
        if data_class not in VALID_CLASSES:
            errors.append(f"invalid data_class '{data_class}'")
        if use_case not in VALID_USE_CASES:
            errors.append(f"invalid use_case '{use_case}'")
        if errors:
            results.append(AuditResult(
                name=name,
                origin=origin,
                data_class=data_class,
                use_case=use_case,
                verdict="NO-GO",
                risk=f"Schema error: {'; '.join(errors)}",
                remediation=(
                    f"Origin must be one of {sorted(VALID_ORIGINS)}; "
                    f"data_class one of {sorted(VALID_CLASSES)}; "
                    f"use_case one of {sorted(VALID_USE_CASES)}."
                ),
                citations=[],
            ))
            continue

        verdict, risk, remediation, citations = _decide(origin, data_class, use_case)
        results.append(AuditResult(
            name=name,
            origin=origin,
            data_class=data_class,
            use_case=use_case,
            verdict=verdict,
            risk=risk,
            remediation=remediation,
            citations=citations,
        ))

    # Sort: NO-GO first, then MITIGATE, then GO
    order = {"NO-GO": 0, "MITIGATE": 1, "GO": 2}
    results.sort(key=lambda r: order.get(r.verdict, 9))
    return results


def render_text(results: List[AuditResult], source: str) -> str:
    lines = []
    lines.append("=" * 72)
    lines.append("AI TRAINING DATA AUDIT")
    lines.append(f"Source: {source}")
    lines.append(f"Sources audited: {len(results)}")
    lines.append("=" * 72)
    lines.append("")

    counts = {"NO-GO": 0, "MITIGATE": 0, "GO": 0}
    for r in results:
        counts[r.verdict] = counts.get(r.verdict, 0) + 1
    lines.append(f"Verdicts: 🔴 NO-GO: {counts['NO-GO']}  🟡 MITIGATE: {counts['MITIGATE']}  🟢 GO: {counts['GO']}")
    lines.append("")
    lines.append("-" * 72)

    for i, r in enumerate(results, 1):
        marker = {"NO-GO": "🔴", "MITIGATE": "🟡", "GO": "🟢"}.get(r.verdict, "•")
        lines.append(f"[{i}] {marker} {r.verdict:<9} — {r.name}")
        lines.append(f"    Origin: {r.origin} | Class: {r.data_class} | Use case: {r.use_case}")
        lines.append("")
        lines.append(f"    Risk:")
        for line in _wrap(r.risk, 6):
            lines.append(line)
        lines.append("")
        lines.append(f"    Remediation:")
        for line in _wrap(r.remediation, 6):
            lines.append(line)
        if r.citations:
            lines.append(f"    Citations: {', '.join(r.citations)}")
        lines.append("")
        lines.append("-" * 72)

    lines.append("")
    lines.append("REMINDER: This audit applies rule-based triage to a 3-dimensional matrix. Always engage")
    lines.append("qualified data privacy / AI counsel for binding decisions.")
    return "\n".join(lines)


def _wrap(text: str, indent: int, width: int = 66) -> List[str]:
    import textwrap
    return textwrap.wrap(text, width=width, initial_indent=" " * indent, subsequent_indent=" " * indent) or [" " * indent + text]


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Audit data sources for AI training eligibility (origin × class × use-case matrix).",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog=__doc__,
    )
    parser.add_argument("path", nargs="?", help="Path to sources JSON (uses embedded sample if omitted)")
    parser.add_argument("--output", choices=("text", "json"), default="text", help="Output format")
    args = parser.parse_args()

    if args.path:
        try:
            with open(args.path, "r", encoding="utf-8") as f:
                payload = json.load(f)
            source = args.path
        except (IOError, OSError) as e:
            print(f"error: could not read {args.path}: {e}", file=sys.stderr)
            return 1
        except json.JSONDecodeError as e:
            print(f"error: invalid JSON in {args.path}: {e}", file=sys.stderr)
            return 1
    else:
        payload = SAMPLE
        source = "<embedded sample: 7 mixed sources>"

    results = audit(payload)

    if args.output == "json":
        print(json.dumps({
            "source": source,
            "count": len(results),
            "verdict_counts": {
                "NO-GO": sum(1 for r in results if r.verdict == "NO-GO"),
                "MITIGATE": sum(1 for r in results if r.verdict == "MITIGATE"),
                "GO": sum(1 for r in results if r.verdict == "GO"),
            },
            "results": [asdict(r) for r in results],
        }, indent=2))
    else:
        print(render_text(results, source))

    return 0


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/data_asset_valuator.py (inlined — save as data_asset_valuator.py to run)

```python
#!/usr/bin/env python3
"""data_asset_valuator.py — Value a B2B customer data corpus + productization viability.

Stdlib-only. Takes a corpus profile and computes:
  - Strategic value score (0-10)
  - Defensibility moat strength (NONE / WEAK / MEDIUM / STRONG)
  - M&A multiplier (ARR uplift range in strategic-buyer scenarios)
  - Productization paths (benchmark / embedding / direct license) with risk profile
  - Contractual constraint impact (% of corpus blocked from productization)

Input schema (JSON):
{
  "data_type": "sales-engagement",       // descriptive
  "customer_count": 380,
  "time_history_years": 2.3,
  "exclusivity": "high",                  // none | low | medium | high
  "freshness": "real-time",               // batch-daily | batch-weekly | near-real-time | real-time
  "msa_carveouts_count": 47,              // # of customers with data-use carve-outs blocking productization
  "anonymization_audit_passed": false,    // k-anonymity >=5 confirmed
  "company_arr_m": 12,                    // company ARR in millions for M&A multiplier math
  "regulated_data_present": false
}

Usage:
    python data_asset_valuator.py                       # uses embedded B2B sample
    python data_asset_valuator.py path/to/corpus.json
    python data_asset_valuator.py corpus.json --output json
"""

import argparse
import json
import sys
from typing import Any, Dict, List


SAMPLE: Dict[str, Any] = {
    "data_type": "Sales engagement logs (email, calls, meetings)",
    "customer_count": 380,
    "time_history_years": 2.3,
    "exclusivity": "high",
    "freshness": "real-time",
    "msa_carveouts_count": 47,
    "anonymization_audit_passed": False,
    "company_arr_m": 12,
    "regulated_data_present": False,
}


EXCLUSIVITY_SCORE = {"none": 0, "low": 2, "medium": 5, "high": 9}
FRESHNESS_SCORE = {"batch-weekly": 2, "batch-daily": 5, "near-real-time": 7, "real-time": 9}


def strategic_value(profile: Dict[str, Any]) -> Dict[str, Any]:
    """Computes strategic value score and moat strength."""
    customers = profile.get("customer_count", 0)
    history = profile.get("time_history_years", 0)
    excl = profile.get("exclusivity", "none")
    fresh = profile.get("freshness", "batch-weekly")

    excl_score = EXCLUSIVITY_SCORE.get(excl, 0)
    fresh_score = FRESHNESS_SCORE.get(fresh, 0)

    # Customer cohort breadth
    if customers >= 500:
        cohort_score = 10
    elif customers >= 200:
        cohort_score = 8
    elif customers >= 100:
        cohort_score = 6
    elif customers >= 50:
        cohort_score = 4
    else:
        cohort_score = 2

    # Time history depth
    if history >= 5:
        history_score = 10
    elif history >= 3:
        history_score = 8
    elif history >= 2:
        history_score = 6
    elif history >= 1:
        history_score = 4
    else:
        history_score = 2

    # Composite
    composite = (excl_score * 2 + fresh_score + cohort_score + history_score) / 5
    composite = round(composite, 1)

    # Moat strength derived from exclusivity + cohort
    if excl_score >= 8 and cohort_score >= 8:
        moat = "STRONG"
        moat_explain = "Exclusivity + breadth means replicating requires 2+ years of customer cohort acquisition."
    elif excl_score >= 5 and cohort_score >= 6:
        moat = "MEDIUM"
        moat_explain = "Defensible but a well-funded competitor with 18-24 months can match."
    elif excl_score >= 2:
        moat = "WEAK"
        moat_explain = "Some unique characteristics but largely replicable from public or commercially-available sources."
    else:
        moat = "NONE"
        moat_explain = "Not a moat — same data is available elsewhere."

    return {
        "composite_score": composite,
        "max_score": 10.0,
        "components": {
            "exclusivity": excl_score,
            "freshness": fresh_score,
            "cohort_breadth": cohort_score,
            "history_depth": history_score,
        },
        "moat_strength": moat,
        "moat_explanation": moat_explain,
    }


def ma_multiplier(profile: Dict[str, Any], strategic: Dict[str, Any]) -> Dict[str, Any]:
    """Computes M&A multiplier range based on moat + corpus characteristics."""
    moat = strategic["moat_strength"]
    arr = profile.get("company_arr_m", 0)
    carveouts = profile.get("msa_carveouts_count", 0)
    customers = profile.get("customer_count", 1)
    carveout_pct = (carveouts / customers * 100) if customers else 0

    # Base multiplier by moat
    base = {
        "STRONG": (1.4, 1.7),
        "MEDIUM": (1.15, 1.35),
        "WEAK": (1.0, 1.1),
        "NONE": (1.0, 1.0),
    }
    low, high = base.get(moat, (1.0, 1.0))

    # Penalty for high carve-out %
    if carveout_pct > 25:
        low *= 0.85
        high *= 0.85
        carveout_note = f"{carveout_pct:.1f}% carve-out rate reduces multiplier ~15% (data is partially un-productizable)."
    elif carveout_pct > 10:
        low *= 0.95
        high *= 0.95
        carveout_note = f"{carveout_pct:.1f}% carve-out rate reduces multiplier ~5%."
    else:
        carveout_note = f"{carveout_pct:.1f}% carve-out rate — within tolerable range, no material multiplier impact."

    low_arr = round(arr * low, 1) if arr else None
    high_arr = round(arr * high, 1) if arr else None

    return {
        "multiplier_low": round(low, 2),
        "multiplier_high": round(high, 2),
        "carveout_pct": round(carveout_pct, 1),
        "carveout_note": carveout_note,
        "valuation_low_m": low_arr,
        "valuation_high_m": high_arr,
        "valuation_note": (
            f"Strategic-buyer scenario: ARR ${arr}M × ({low:.2f} - {high:.2f}) = ${low_arr}M - ${high_arr}M ARR-equivalent."
            if arr else "Provide company_arr_m to compute valuation range."
        ),
    }


def productization_paths(profile: Dict[str, Any], strategic: Dict[str, Any]) -> List[Dict[str, Any]]:
    """Returns ranked productization paths with risk and viability."""
    customers = profile.get("customer_count", 0)
    carveouts = profile.get("msa_carveouts_count", 0)
    carveout_pct = (carveouts / customers * 100) if customers else 0
    anon_passed = profile.get("anonymization_audit_passed", False)
    regulated = profile.get("regulated_data_present", False)
    moat = strategic["moat_strength"]

    paths = []

    # Path 1: Industry benchmark report
    benchmark_risk = "LOW"
    benchmark_blockers = []
    if not anon_passed:
        benchmark_blockers.append("Anonymization audit (k-anonymity ≥ 5) required before publication")
    if regulated:
        benchmark_risk = "MEDIUM"
        benchmark_blockers.append("Regulated data present — additional compliance review required")
    paths.append({
        "path": "Industry benchmark report (anonymized aggregates)",
        "risk": benchmark_risk,
        "revenue_potential": "Low ($50K-$500K/yr) but high credibility lift",
        "viability": "HIGH" if not regulated else "MEDIUM",
        "blockers": benchmark_blockers or ["No structural blockers"],
        "first_step": (
            "Run anonymization audit on top-3 metrics; draft quarterly benchmark report; "
            "send to customers as opt-in value-add before public release."
        ),
    })

    # Path 2: Anonymized embedding endpoint
    embed_risk = "MEDIUM"
    embed_blockers = []
    if not anon_passed:
        embed_blockers.append("Anonymization audit required; embeddings can leak training data")
    if carveout_pct > 0:
        embed_blockers.append(
            f"{int(carveouts)} customers have MSA carve-outs blocking productized use of their data"
        )
    if regulated:
        embed_risk = "HIGH"
        embed_blockers.append("Regulated data present — embeddings may retain re-identifiable signal")
    paths.append({
        "path": "Anonymized embedding endpoint (AI features for customers)",
        "risk": embed_risk,
        "revenue_potential": "Medium ($500K-$3M/yr) as platform feature OR add-on",
        "viability": "HIGH" if moat in ("STRONG", "MEDIUM") and not regulated else "MEDIUM",
        "blockers": embed_blockers,
        "first_step": (
            "Pilot embedding endpoint with 3 design-partner customers; memorization tests; "
            "DPA addendum covering training-data flow."
        ),
    })

    # Path 3: Direct data licensing
    license_risk = "HIGH"
    license_blockers = []
    if carveout_pct > 10:
        license_blockers.append(
            f"{carveout_pct:.1f}% of customers ({int(carveouts)}) have MSA carve-outs — direct licensing is "
            "legally infeasible without re-papering or carve-out-excluded dataset"
        )
    license_blockers.append("Requires GDPR Art. 26 joint-controller analysis if EU customers present")
    if regulated:
        license_blockers.append("Regulated data licensing requires framework-specific consent + DPA")
    paths.append({
        "path": "Direct data licensing (to AI labs, data brokers, or industry players)",
        "risk": license_risk,
        "revenue_potential": "High ($2M-$20M/yr) at scale but high customer-trust cost",
        "viability": "LOW" if carveout_pct > 10 or regulated else "MEDIUM",
        "blockers": license_blockers,
        "first_step": (
            "First decide if customer trust impact is acceptable. If yes: re-paper 47 carve-out customers "
            "OR build carve-out-excluded dataset; engage data broker counsel; draft customer comms plan."
        ),
    })

    return paths


def recommend_path(paths: List[Dict[str, Any]]) -> str:
    """Picks the highest-viability lowest-risk path as the recommended starting point."""
    # Score: viability rank * 10 + (4 - risk_rank)
    viability_rank = {"HIGH": 3, "MEDIUM": 2, "LOW": 1}
    risk_rank = {"LOW": 3, "MEDIUM": 2, "HIGH": 1}

    scored = [
        (viability_rank.get(p["viability"], 0) * 10 + risk_rank.get(p["risk"], 0), p)
        for p in paths
    ]
    scored.sort(key=lambda x: -x[0])
    return scored[0][1]["path"]


def analyze(profile: Dict[str, Any]) -> Dict[str, Any]:
    strategic = strategic_value(profile)
    ma = ma_multiplier(profile, strategic)
    paths = productization_paths(profile, strategic)
    recommended = recommend_path(paths)
    return {
        "strategic_value": strategic,
        "ma_multiplier": ma,
        "productization_paths": paths,
        "recommended_starting_path": recommended,
    }


def render_text(result: Dict[str, Any], profile: Dict[str, Any], source: str) -> str:
    lines = []
    lines.append("=" * 72)
    lines.append("DATA ASSET VALUATION")
    lines.append(f"Source: {source}")
    lines.append("=" * 72)
    lines.append("")
    lines.append(f"Corpus: {profile.get('data_type')}")
    lines.append(f"  Customers: {profile.get('customer_count')} | History: {profile.get('time_history_years')} years")
    lines.append(f"  Exclusivity: {profile.get('exclusivity')} | Freshness: {profile.get('freshness')}")
    lines.append(f"  MSA carve-outs: {profile.get('msa_carveouts_count')} customer(s)")
    lines.append(f"  Anonymization audit passed: {profile.get('anonymization_audit_passed')}")
    lines.append(f"  Regulated data present: {profile.get('regulated_data_present')}")
    lines.append("")
    lines.append("-" * 72)

    sv = result["strategic_value"]
    lines.append(f"STRATEGIC VALUE: {sv['composite_score']} / {sv['max_score']}")
    lines.append("  Components:")
    for k, v in sv["components"].items():
        lines.append(f"    {k:<20} {v}/10")
    lines.append(f"  Moat strength: {sv['moat_strength']}")
    for line in _wrap(f"  {sv['moat_explanation']}", 2):
        lines.append(line)
    lines.append("")
    lines.append("-" * 72)

    ma = result["ma_multiplier"]
    lines.append(f"M&A MULTIPLIER (strategic-buyer scenario):")
    lines.append(f"  Range: {ma['multiplier_low']}x – {ma['multiplier_high']}x ARR")
    if ma.get("valuation_low_m") is not None:
        lines.append(f"  Valuation impact: ${ma['valuation_low_m']}M – ${ma['valuation_high_m']}M ARR-equivalent")
    for line in _wrap(f"  {ma['carveout_note']}", 2):
        lines.append(line)
    lines.append("")
    lines.append("-" * 72)
    lines.append("PRODUCTIZATION PATHS:")
    lines.append("")

    for i, p in enumerate(result["productization_paths"], 1):
        lines.append(f"  [{i}] {p['path']}")
        lines.append(f"      Risk: {p['risk']} | Viability: {p['viability']} | Revenue: {p['revenue_potential']}")
        lines.append(f"      Blockers:")
        for b in p["blockers"]:
            lines.append(f"        - {b}")
        lines.append(f"      First step:")
        for line in _wrap(p["first_step"], 8):
            lines.append(line)
        lines.append("")

    lines.append("-" * 72)
    lines.append(f"RECOMMENDED STARTING PATH: {result['recommended_starting_path']}")
    lines.append("")
    lines.append("REMINDER: This valuation is a triage. Any actual productization, licensing, or M&A use")
    lines.append("requires legal + data privacy review. Customer-trust impact is often the binding constraint,")
    lines.append("not legal feasibility.")
    return "\n".join(lines)


def _wrap(text: str, indent: int, width: int = 70) -> List[str]:
    import textwrap
    return textwrap.wrap(text, width=width, initial_indent=" " * indent, subsequent_indent=" " * indent) or [" " * indent + text]


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Value a B2B customer data corpus + productization paths.",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog=__doc__,
    )
    parser.add_argument("path", nargs="?", help="Path to corpus JSON (uses embedded sample if omitted)")
    parser.add_argument("--output", choices=("text", "json"), default="text", help="Output format")
    args = parser.parse_args()

    if args.path:
        try:
            with open(args.path, "r", encoding="utf-8") as f:
                profile = json.load(f)
            source = args.path
        except (IOError, OSError) as e:
            print(f"error: could not read {args.path}: {e}", file=sys.stderr)
            return 1
        except json.JSONDecodeError as e:
            print(f"error: invalid JSON in {args.path}: {e}", file=sys.stderr)
            return 1
    else:
        profile = SAMPLE
        source = "<embedded sample: B2B SaaS sales engagement, 380 customers, 47 carve-outs>"

    result = analyze(profile)

    if args.output == "json":
        print(json.dumps({"source": source, "profile": profile, **result}, indent=2))
    else:
        print(render_text(result, profile, source))

    return 0


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/data_product_strategy_picker.py (inlined — save as data_product_strategy_picker.py to run)

```python
#!/usr/bin/env python3
"""data_product_strategy_picker.py — Pick data architecture + build-vs-buy + sequencing.

Stdlib-only. Takes a company profile and outputs:
  - Recommended architecture (warehouse / lakehouse / data mesh) with reasoning + kill criteria
  - Build-vs-buy decision per layer (storage, ELT, modeling, BI, feature store, ML platform)
  - 12-month sequencing roadmap

The recommendation is deterministic, derived from the profile, not pattern-matched.

Input schema (JSON):
{
  "stage": "series-a",            // seed | series-a | series-b | growth | late-stage
  "data_team_size": 3,
  "internal_consumers": 8,         // distinct people/teams consuming data weekly
  "data_volume_tb": 4.5,
  "ml_models_in_prod": 1,
  "company_type": "b2b-saas",     // b2b-saas | b2c-saas | consumer | marketplace | enterprise
  "has_data_culture": false,       // federated ownership culture in place? (mesh prerequisite)
  "near_term_priorities": [
    "self-serve-bi",
    "improve-pipeline-reliability"
  ]
}

Usage:
    python data_product_strategy_picker.py                       # uses embedded Series A SaaS
    python data_product_strategy_picker.py path/to/profile.json
    python data_product_strategy_picker.py profile.json --output json
"""

import argparse
import json
import sys
from typing import Any, Dict, List, Tuple


SAMPLE: Dict[str, Any] = {
    "stage": "series-a",
    "data_team_size": 3,
    "internal_consumers": 8,
    "data_volume_tb": 4.5,
    "ml_models_in_prod": 1,
    "company_type": "b2b-saas",
    "has_data_culture": False,
    "near_term_priorities": ["self-serve-bi", "improve-pipeline-reliability"],
}


def pick_architecture(profile: Dict[str, Any]) -> Tuple[str, str, List[str]]:
    """Returns (architecture, reasoning, kill_criteria)."""
    consumers = profile.get("internal_consumers", 0)
    volume = profile.get("data_volume_tb", 0)
    ml_models = profile.get("ml_models_in_prod", 0)
    culture = profile.get("has_data_culture", False)
    stage = profile.get("stage", "")

    # Data mesh: requires 25+ consumers across 4+ domains AND federated culture
    if consumers >= 25 and culture and stage in ("growth", "late-stage"):
        return (
            "DATA MESH",
            f"{consumers} data consumers across enough domains to justify federated ownership; "
            "stated data-culture maturity supports the operational overhead.",
            [
                "Stop and revert if 6 months in: producing teams haven't adopted ownership (typical failure mode)",
                "Stop if: central data platform team is still doing >50% of data product work",
                "Stop if: domain teams complain about platform onboarding (signals platform isn't truly self-serve)",
            ],
        )

    # Mesh ambition without prerequisites
    if consumers >= 25 and not culture:
        return (
            "LAKEHOUSE (defer mesh)",
            f"{consumers} consumers is mesh-sized BUT no federated ownership culture in place; mesh "
            "without culture fails. Run lakehouse with hub-and-spoke until ownership culture matures.",
            [
                "Revisit mesh in 18 months once 3+ domain teams own their own data products",
                "Stop hub-and-spoke if central team is bottleneck > 60% of requests",
            ],
        )

    # Lakehouse: 5+ consumers OR ML workloads OR >2TB
    if consumers >= 5 or ml_models >= 1 or volume >= 2:
        return (
            "LAKEHOUSE",
            (
                f"{consumers} data consumer(s), {ml_models} ML model(s) in prod, {volume}TB. "
                "Pure warehouse is too rigid for ML; pure data lake too unstructured for BI. "
                "Lakehouse (warehouse + object storage with table format like Iceberg/Delta) "
                "covers both with one substrate."
            ),
            [
                "Downgrade to warehouse-only if ML models retired and data shrinks below 2TB",
                "Upgrade to mesh only if 25+ consumers AND federated culture",
                "Stop investment if vendor lock-in becomes unacceptable (lakehouse table formats mitigate this)",
            ],
        )

    # Warehouse only
    return (
        "WAREHOUSE ONLY",
        (
            f"{consumers} consumer(s), {volume}TB, {ml_models} ML model(s). Sub-scale for lakehouse "
            "complexity. Single warehouse (Snowflake / BigQuery / Postgres) + dbt is the simplest viable "
            "stack at this stage."
        ),
        [
            "Upgrade to lakehouse when ANY of: 5+ consumers, 2TB+ data, 1+ ML model in prod",
            "Stop investment in custom modeling if SaaS BI vendor solves it (avoid premature dbt complexity)",
        ],
    )


def build_vs_buy(profile: Dict[str, Any], architecture: str) -> List[Dict[str, str]]:
    """Returns build-vs-buy decision per layer."""
    consumers = profile.get("internal_consumers", 0)
    ml_models = profile.get("ml_models_in_prod", 0)
    company_type = profile.get("company_type", "")

    decisions = []

    # Storage / warehouse
    decisions.append({
        "layer": "Storage / Warehouse",
        "decision": "BUY",
        "vendor_suggestion": "Snowflake / BigQuery / Databricks (lakehouse) or Postgres (warehouse-only)",
        "rationale": "Storage is commodity. Building distributed storage is a 50-engineer-year investment with no business return unless you are a data-infra company.",
    })

    # ELT / ingest
    decisions.append({
        "layer": "ELT / Ingest",
        "decision": "BUY",
        "vendor_suggestion": "Fivetran / Airbyte / Stitch",
        "rationale": "Connector maintenance is a moving target (200+ source APIs). Build only if your source isn't supported and is critical (then contribute upstream).",
    })

    # Modeling
    decisions.append({
        "layer": "Modeling / Transformations",
        "decision": "BUILD",
        "vendor_suggestion": "dbt + your domain logic (dbt itself is open source)",
        "rationale": "This is your IP. Your domain logic encodes how the business actually works — vendors cannot supply it.",
    })

    # BI
    if consumers < 100:
        decisions.append({
            "layer": "BI / Dashboards",
            "decision": "BUY",
            "vendor_suggestion": "Metabase (cheap) / Looker (enterprise) / Mode (analyst-friendly) / Hex (notebooks+BI)",
            "rationale": f"At {consumers} consumers, building BI is a distraction. SaaS BI is mature; pick one that matches your analyst skillset.",
        })
    else:
        decisions.append({
            "layer": "BI / Dashboards",
            "decision": "BUY + consider embedded for customer-facing analytics",
            "vendor_suggestion": "Looker / Sigma + (Cube.dev or Embeddable) for customer-facing",
            "rationale": f"At {consumers} consumers, BI is critical. If you're a B2B SaaS with customer-facing analytics, embedded BI is a real build-vs-buy decision; usually still buy.",
        })

    # Feature store
    if ml_models < 3:
        decisions.append({
            "layer": "Feature Store",
            "decision": "DEFER",
            "vendor_suggestion": "(none yet — use dbt + simple feature tables)",
            "rationale": f"{ml_models} model(s) in prod. Feature stores pay off at 3+ models sharing features. Premature investment is a maintenance burden.",
        })
    else:
        decisions.append({
            "layer": "Feature Store",
            "decision": "BUY (Tecton / Hopsworks) or BUILD (Feast)",
            "vendor_suggestion": "Tecton (managed) or Feast (open source)",
            "rationale": f"{ml_models} models is the threshold where feature reuse + governance matter more than simplicity.",
        })

    # ML platform
    if ml_models < 5:
        decisions.append({
            "layer": "ML Platform",
            "decision": "DEFER",
            "vendor_suggestion": "(none yet — use notebooks + scheduled training jobs)",
            "rationale": f"{ml_models} models. ML platforms (Databricks ML, Vertex AI, SageMaker) make sense at 5+ models with active retraining; before that, the platform overhead exceeds the value.",
        })
    else:
        decisions.append({
            "layer": "ML Platform",
            "decision": "BUY",
            "vendor_suggestion": "Databricks ML / Vertex AI / SageMaker",
            "rationale": f"{ml_models} models with active retraining. Platform handles experiment tracking, deployment, monitoring — all of which become painful to build at this scale.",
        })

    return decisions


def sequence_roadmap(profile: Dict[str, Any], architecture: str) -> List[Dict[str, str]]:
    """Returns 4-quarter sequencing roadmap based on priorities + architecture."""
    priorities = profile.get("near_term_priorities", [])
    ml_models = profile.get("ml_models_in_prod", 0)

    roadmap = []

    # Q1: always reliability first if pipeline issues exist
    if "improve-pipeline-reliability" in priorities or "reliability" in str(priorities):
        roadmap.append({
            "quarter": "Q1",
            "focus": "Pipeline reliability",
            "deliverables": "SLA on top-3 critical pipelines (freshness, completeness); on-call rotation; data quality tests in dbt",
        })
    else:
        roadmap.append({
            "quarter": "Q1",
            "focus": "Foundation",
            "deliverables": "Centralized ingest (Fivetran/Airbyte); dbt for top-5 marts; basic data quality tests",
        })

    # Q2
    if "self-serve-bi" in priorities:
        roadmap.append({
            "quarter": "Q2",
            "focus": "Self-serve BI",
            "deliverables": "BI tool rollout to non-data teams; semantic layer (dbt metrics or LookML); training program",
        })
    else:
        roadmap.append({
            "quarter": "Q2",
            "focus": "Coverage",
            "deliverables": "Extend dbt to top-10 marts; document data lineage; add domain-specific data quality tests",
        })

    # Q3
    if ml_models >= 1 or "ml" in str(priorities).lower():
        roadmap.append({
            "quarter": "Q3",
            "focus": "ML enablement",
            "deliverables": "First feature-store table for top-1 production model; experiment tracking (MLflow / W&B); model monitoring",
        })
    else:
        roadmap.append({
            "quarter": "Q3",
            "focus": "Embed analysts",
            "deliverables": "Embedded analysts in 2-3 functional teams; central team owns platform; SLAs renegotiated",
        })

    # Q4: evaluate + decide
    roadmap.append({
        "quarter": "Q4",
        "focus": "Evaluate and decide",
        "deliverables": "Re-run this picker with updated profile; decide on year-2 architecture (e.g., introduce feature store, evaluate mesh prereqs)",
    })

    return roadmap


def analyze(profile: Dict[str, Any]) -> Dict[str, Any]:
    architecture, reasoning, kill_criteria = pick_architecture(profile)
    decisions = build_vs_buy(profile, architecture)
    roadmap = sequence_roadmap(profile, architecture)
    return {
        "architecture": architecture,
        "reasoning": reasoning,
        "kill_criteria": kill_criteria,
        "build_vs_buy": decisions,
        "roadmap_12mo": roadmap,
    }


def render_text(result: Dict[str, Any], profile: Dict[str, Any], source: str) -> str:
    lines = []
    lines.append("=" * 72)
    lines.append("DATA PRODUCT STRATEGY")
    lines.append(f"Source: {source}")
    lines.append("=" * 72)
    lines.append("")
    lines.append("Profile:")
    lines.append(f"  Stage: {profile.get('stage')} | Team: {profile.get('data_team_size')} | Consumers: {profile.get('internal_consumers')}")
    lines.append(f"  Data volume: {profile.get('data_volume_tb')}TB | ML models in prod: {profile.get('ml_models_in_prod')}")
    lines.append(f"  Company type: {profile.get('company_type')} | Data culture in place: {profile.get('has_data_culture')}")
    lines.append("")
    lines.append("-" * 72)
    lines.append(f"RECOMMENDED ARCHITECTURE: {result['architecture']}")
    lines.append("")
    lines.append("Reasoning:")
    for line in _wrap(result["reasoning"], 2):
        lines.append(line)
    lines.append("")
    lines.append("Kill criteria (when to abandon this choice):")
    for k in result["kill_criteria"]:
        lines.append(f"  • {k}")
    lines.append("")
    lines.append("-" * 72)
    lines.append("BUILD vs BUY (per layer):")
    lines.append("")
    for d in result["build_vs_buy"]:
        lines.append(f"  {d['layer']:<32} {d['decision']}")
        lines.append(f"    Vendor: {d['vendor_suggestion']}")
        for line in _wrap(f"Rationale: {d['rationale']}", 4):
            lines.append(line)
        lines.append("")
    lines.append("-" * 72)
    lines.append("12-MONTH ROADMAP:")
    lines.append("")
    for r in result["roadmap_12mo"]:
        lines.append(f"  {r['quarter']}: {r['focus']}")
        for line in _wrap(r["deliverables"], 6):
            lines.append(line)
        lines.append("")
    lines.append("-" * 72)
    lines.append("REMINDER: Re-run this picker quarterly with updated profile. Architecture is not a once-")
    lines.append("and-done decision — kill criteria exist for a reason.")
    return "\n".join(lines)


def _wrap(text: str, indent: int, width: int = 68) -> List[str]:
    import textwrap
    return textwrap.wrap(text, width=width, initial_indent=" " * indent, subsequent_indent=" " * indent) or [" " * indent + text]


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Pick data architecture + build-vs-buy + sequencing roadmap from a company profile.",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog=__doc__,
    )
    parser.add_argument("path", nargs="?", help="Path to profile JSON (uses embedded sample if omitted)")
    parser.add_argument("--output", choices=("text", "json"), default="text", help="Output format")
    args = parser.parse_args()

    if args.path:
        try:
            with open(args.path, "r", encoding="utf-8") as f:
                profile = json.load(f)
            source = args.path
        except (IOError, OSError) as e:
            print(f"error: could not read {args.path}: {e}", file=sys.stderr)
            return 1
        except json.JSONDecodeError as e:
            print(f"error: invalid JSON in {args.path}: {e}", file=sys.stderr)
            return 1
    else:
        profile = SAMPLE
        source = "<embedded sample: Series A B2B SaaS, 3-person data team>"

    result = analyze(profile)

    if args.output == "json":
        print(json.dumps({"source": source, "profile": profile, **result}, indent=2))
    else:
        print(render_text(result, profile, source))

    return 0


if __name__ == "__main__":
    sys.exit(main())
```
