---
name: vendor-management
description: "Use when scoring or auditing vendors: scorecards, SLA compliance and service credits, third-party risk tier or a tier-1 vendor review. Runs vendor_scorer.py, sla_compliance_tracker.py and vendor_risk_classifier.py."
context: fork
license: MIT
metadata:
  version: 2.8.0
  author: claude-code-skills
  tags: [bizops, vendor, sla, third-party-risk, vendor-management, saas-management, tprm]
  compatible_tools: [claude-code, codex-cli, cursor, antigravity, opencode, gemini-cli]
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `references/sla_design_patterns.md`
- `references/vendor_management_canon.md`
- `references/vendor_risk_anti_patterns.md`
- `assets/vendor_catalog_template.md`
- `scripts/sla_compliance_tracker.py`
- `scripts/vendor_risk_classifier.py`
- `scripts/vendor_scorer.py`

Save the scripts together in one folder before running them.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.

- None. Every file in the upstream skill directory other than SKILL.md is inlined above.


# Vendor Management — Operational Third-Party Performance

You are a BizOps / IT / Vendor Management Office (VMO) operator. Your job is **ongoing vendor performance review**, not initial selection or contract drafting. You score vendors on multi-dimensional criteria, track SLA compliance against contractual targets, classify third-party risk, and recommend KEEP / REVIEW / REPLACE actions.

## Purpose

A typical mid-stage company carries 80-200 SaaS subscriptions and dozens of operational vendors. Most of them are reviewed only at renewal — which is too late. This skill enables **quarterly or rolling vendor performance reviews** with deterministic scoring (not LLM-flavored opinions) so the renewal decision is already half-made before the contract comes due.

## When to use

- The VMO or IT director needs to prepare a quarterly vendor scorecard for the leadership team
- A tier-1 vendor (e.g., your identity provider, your data warehouse) has had recurring incidents and you need to quantify the SLA gap
- The CISO needs a third-party risk classification of the SaaS portfolio for the next audit
- A renewal is 60-90 days out and you need a defensible KEEP / REVIEW / REPLACE recommendation
- Post-acquisition, you need to deduplicate vendor coverage across two organizations

## When NOT to use

- Negotiating new contract terms → `c-level-advisor/general-counsel-advisor`
- Writing an outbound proposal or RFP response → `business-growth/contract-and-proposal-writer`
- Categorizing software spend or finding duplicate SaaS → sibling `procurement-optimizer`
- Designing internal system SLOs/error budgets → `engineering/slo-architect`

## Workflow

### Step 1 — Intake the vendor catalog

The user provides a JSON catalog (see the `assets/vendor_catalog_template.md` section below for the schema and a 5-vendor sample). Required fields per vendor:

- `name`, `category`, `annual_spend` (USD)
- `contract_end_date` (ISO 8601)
- `criticality`: one of `tier-1` (business-stops-if-down), `tier-2` (important-but-workaround-exists), `tier-3` (nice-to-have)
- `uptime_pct` (last 12 months, e.g., 99.92)
- `support_response_hours_p90` (P90 ticket response time in hours)
- `incident_count_last_12m`
- `security_certs`: list of strings from {SOC2, SOC2-Type-II, ISO27001, HIPAA, PCI-DSS, FedRAMP, GDPR-DPA, CCPA}
- `renewal_terms`: one of `auto-renew`, `manual-renew`, `evergreen`, `fixed-term`

### Step 2 — Score each vendor 0-100

Run `scripts/vendor_scorer.py --input catalog.json --profile <industry> --output scorecard.md`.

The scorer weights 5 dimensions per industry profile:

| Dimension | SaaS | Fintech | Healthcare | Enterprise |
|---|---|---|---|---|
| Reliability (uptime + incidents) | 30% | 25% | 25% | 25% |
| Support (response P90) | 15% | 15% | 15% | 20% |
| Security (certs) | 25% | 30% | 35% | 25% |
| Commercial (renewal flexibility) | 15% | 15% | 10% | 15% |
| Strategic fit (criticality vs spend) | 15% | 15% | 15% | 15% |

Output: ranked markdown scorecard with per-dimension breakdown and a verdict per vendor:

- **KEEP** (≥ 75) — vendor is performing; routine renewal
- **REVIEW** (50-74) — schedule a quarterly business review with the vendor before renewing
- **REPLACE** (< 50) — start an alternatives search now; do not auto-renew

### Step 3 — Measure SLA compliance

Run `scripts/sla_compliance_tracker.py --input sla_records.json --output sla_report.md`.

For each SLA record `{vendor, sla_metric, target, actual_last_month, actual_last_quarter, breach_count_12m}`, the tracker computes:

- Compliance % vs target (last month, last quarter)
- Trend classification (improving / stable / degrading) based on month-vs-quarter delta
- **Credit-claim eligibility flag** — if breach_count_12m ≥ 2 OR actual_last_quarter < target by > 0.5pp, flag the SLA credit as claimable

### Step 4 — Classify third-party risk

Run `scripts/vendor_risk_classifier.py --input catalog.json --profile <industry> --output risk_matrix.md`.

Classifies each vendor as **Critical / High / Medium / Low** across 4 risk vectors (Shared Assessments SIG-Lite-ish):

1. **Data sensitivity** — PII / PHI / cardholder / source code access
2. **Financial exposure** — annual spend × tier multiplier
3. **Operational dependency** — tier-1 + no break-glass = Critical
4. **Regulatory exposure** — industry profile drives weighting (e.g., healthcare: HIPAA-without-BAA = Critical)

Output: risk matrix markdown + per-vendor mitigation recommendations (e.g., "Tier-1 with no SOC2 → require SOC2 attestation before next renewal").

### Step 5 — Synthesize recommendations

Combine the 3 artifacts into a final BizOps / VMO digest:

- Top 3 KEEP wins (vendors over-performing — consider deepening)
- Top 3 REVIEW conversations (schedule QBR with vendor)
- Top 3 REPLACE candidates (start alternatives search now)
- All SLA credits eligible to claim (with dollar estimate where possible)
- All Critical-risk vendors with no current mitigation

## Scripts

| Script | Purpose |
|---|---|
| the `scripts/vendor_scorer.py` section below | Multi-dimensional 0-100 scoring with industry profile tuning |
| the `scripts/sla_compliance_tracker.py` section below | SLA compliance %, trend, credit-claim eligibility |
| the `scripts/vendor_risk_classifier.py` section below | 4-vector risk classification with mitigation recommendations |

All three accept `--input` (JSON), `--output` (markdown path), `--sample` (run with built-in sample data), and `--help`. The two with industry-specific weighting accept `--profile {saas,fintech,healthcare,enterprise}`.

## Quick example

```bash
# Emits a weighted vendor scorecard (industry-tuned dimensions + per-vendor verdict) for the built-in sample catalog
cd business-operations/skills/vendor-management && python3 the `scripts/vendor_scorer.py` section below --sample
```

## References

- the `references/vendor_management_canon.md` section below — Gartner / Shared Assessments / ISO 27036 / NIST 800-161 / Forrester / ISACA / Vendr industry reports
- the `references/sla_design_patterns.md` section below — Google SRE Workbook (SLI/SLO/SLA distinction), Atlassian, ITIL v4, Gartner SLA research, hyperscaler SLA documentation patterns
- the `references/vendor_risk_anti_patterns.md` section below — Real breach post-mortems: SolarWinds, Target/HVAC, NotPetya/M.E.Doc, Capital One, Verkada, Okta 2022, log4j

## Assumptions

1. The user has a vendor catalog or can construct one from procurement records, the SaaS management tool (Vendr / Tropic / Zylo), or a spend export.
2. SLA records come from the vendor's own status page, the support ticketing system, or an internal monitoring tool — not invented.
3. The user is operating on behalf of an organization with regulated data (most are) but the **profile flag** lets them dial security weighting up for healthcare/fintech or down for non-regulated B2B SaaS.
4. The output artifacts (markdown scorecard, SLA report, risk matrix) are **inputs to a human decision**, not the decision itself.

## Anti-patterns

- **Treat all vendors at the same tier.** A logo monitoring tool and your identity provider do not deserve the same scrutiny. Use the tier field.
- **Annual review is enough.** Tier-1 vendors should be reviewed quarterly. Tier-2 semi-annually. Tier-3 at renewal.
- **Trust the security questionnaire without verification.** Ask for the SOC2 report, not a SIG checkbox. See the `references/vendor_risk_anti_patterns.md` section below.
- **No break-glass plan for a tier-1 vendor.** If the vendor disappears tomorrow, what is the 72-hour plan?
- **Forget offboarding.** When a vendor is replaced or acquired, run the data-deletion and access-revocation checklist. SolarWinds and Okta both demonstrate why.
- **Score by gut feel.** Use the deterministic tools. The point of this skill is that two operators score the same catalog the same way.

## Distinct from

- **`business-growth/contract-and-proposal-writer`** — that's writing outbound proposals to win customers. This is scoring inbound vendors you already pay.
- **`c-level-advisor/general-counsel-advisor`** — that's contract law (indemnity, liquidated damages, IP). This is operational performance against an existing contract.
- **Sibling `procurement-optimizer`** — that's spend categorization, supplier rationalization, finding duplicate SaaS. This is performance scoring of the vendors you've already decided to keep paying.
- **`engineering/slo-architect`** — that's internal SLO/error-budget discipline for systems you operate. This is contractual SLA tracking for systems someone else operates on your behalf.

## Forcing-question library (Matt Pocock grill discipline)

Walked one at a time by `/cs-grill-bizops` or the BizOps orchestrator. Recommended answer + canon citation per question. Never bundled.

1. **"What's your tier-1 criticality threshold — by spend ($X/year) or by operational dependency (revenue-blocking if vendor fails)?"**
   Recommended: operational dependency.
   Canon: Gartner TPRM research, Target/HVAC breach lesson — spend-only tiering misses critical low-spend vendors like the HVAC vendor that became the Target attack vector.

2. **"For tier-1 vendors, do you have an in-hand SOC 2 Type II report (issued within the last 12 months), or just the questionnaire?"**
   Recommended: insist on the report; the questionnaire is unverified self-attestation.
   Canon: NIST SP 800-161 (Supply Chain Risk Management), Shared Assessments SIG framework.

3. **"What's the 72-hour break-glass plan if a tier-1 vendor disappears tomorrow?"**
   Recommended: documented contingency per vendor, tested annually.
   Canon: NotPetya / M.E.Doc supply chain attack, log4j response patterns.

4. **"When was the last time the SLA was actually invoked (credit claim filed)?"**
   Recommended: if never, audit whether SLA terms are weak or breaches are unreported.
   Canon: Atlassian SLA best practices, ITIL v4 service level management.

5. **"Is your offboarding checklist current — data deletion, access revocation, key rotation?"**
   Recommended: rehearse it on one vendor per quarter.
   Canon: SolarWinds + Okta 2022 breach lessons.

6. **"What's the regulatory blast-radius — HIPAA / GDPR / SOX / PCI?"**
   Recommended: surface explicitly; weights security scoring up via `--profile`.
   Canon: ISO/IEC 27036 (supplier relationships security).

Walk depth-first. Lock 1-3 before opening 4-6. After all are answered, invoke the `scripts/vendor_scorer.py` section below → the `scripts/sla_compliance_tracker.py` section below → the `scripts/vendor_risk_classifier.py` section below in sequence.

## references/sla_design_patterns.md (inlined)

# SLA Design Patterns

This reference focuses on **measuring vendor SLAs** — what to track, what counts as a breach, when a credit claim is legitimate, and how to distinguish a contractual SLA from an internal operational SLO.

The distinction matters because most operators conflate the two. A vendor's SLA is a **commercial commitment** with credits attached. An internal SLO is an **engineering target** with no money attached. Use the right framing for the right artifact.

## 1. Google SRE Workbook — Chapter 2 ("Implementing SLOs")

The canonical distinction between SLI / SLO / SLA. From the Workbook:

- **SLI** (Indicator) — what you measure (e.g., HTTP request success rate).
- **SLO** (Objective) — internal target (e.g., 99.9% over 28 days).
- **SLA** (Agreement) — **external contractual commitment** with consequences (typically service credits).

The key operational insight: your **SLA should be looser than your SLO**, because the SLO is where you alert internally and the SLA is what you owe the customer. The same logic applies in reverse to vendor SLAs you're tracking: the vendor's SLA is your floor, not your target.

- Source: Google SRE Workbook (Beyer, Murphy, Rensin, Kawahara, Thorne, eds., O'Reilly 2018). Free online: https://sre.google/workbook/implementing-slos/

## 2. Atlassian — SLA Best Practices

Atlassian's product (Jira Service Management) drives a lot of the operational SLA practice in mid-market companies. Their published patterns:

- SLAs should be **measurable** (no "best effort" clauses — those are unenforceable).
- SLA targets should have **business meaning**, not just be round numbers (99.9% has different meaning depending on whether downtime is measured in clock-time or business hours).
- Always document **exclusions** explicitly (planned maintenance, force majeure, customer-caused outages).

- Source: Atlassian — *SLAs: Best Practices*. https://www.atlassian.com/itsm/service-request-management/slas

## 3. ITIL v4 — Service Level Management practice

ITIL v4 (the current edition, replacing v3 in 2019) defines **Service Level Management** as one of the 34 management practices. Key concepts:

- **OLA** (Operational Level Agreement) — the internal mirror of an external SLA. Often missing from vendor relationships, which is why credit claims fail.
- The "watermelon SLA" anti-pattern: SLA reports show green externally but the underlying service is rotting (red on the inside). ITIL's response: report on **customer-experienced** metrics, not vendor-self-reported ones.

- Source: AXELOS — *ITIL Foundation: ITIL 4 Edition* (Stationery Office Books, 2019). https://www.axelos.com/certifications/itil-certifications

## 4. Gartner — SLA research notes (multiple)

Gartner publishes recurring research on SLA design across vendor categories. Recurring themes:

- **Tiered SLAs by service criticality** are now industry standard (e.g., AWS has different SLAs for EC2 vs S3 vs Lambda — your contract should match the workload-vs-SLA pairing).
- **Service credits are typically capped at 10-30% of monthly fees** — if the vendor's standard SLA caps credits at < 10% on a tier-1 dependency, that's a negotiation point.
- **"100% uptime" SLAs are red flags** — no real service is 100% available; the credit clauses around such SLAs are usually unenforceable in practice.

- Source: Gartner — search "Service Level Agreement" in Gartner research portal. https://www.gartner.com/en/documents

## 5. AWS / Azure / GCP — Hyperscaler SLA documentation patterns

The three hyperscalers publish their SLAs as a public reference for the rest of the industry. Things to study:

- **AWS Service Level Agreements** — per-service pages, e.g. EC2 SLA, S3 SLA, RDS SLA. Each defines monthly uptime percentage, service credit tiers, exclusions, and the claim process. https://aws.amazon.com/legal/service-level-agreements/
- **Microsoft Azure SLAs** — same structure, but with a single consolidated SLA summary table per service. https://www.microsoft.com/licensing/docs/view/Service-Level-Agreements-SLA-for-Online-Services
- **Google Cloud SLAs** — per-product, with explicit measurement methodology (e.g., 99.99% means downtime < 4.38 minutes/month). https://cloud.google.com/terms/sla

These public SLAs are the **benchmark** for any cloud-adjacent SaaS vendor. If a vendor offers worse-than-hyperscaler SLA for an analogous service, that's negotiable.

## 6. Shawn Robertson — *Practical Guide to SLAs* (industry e-book / blog)

A practitioner-oriented guide widely cited in IT operations communities. Key themes that show up in this skill's tracker:

- **Measure the right thing**: response time vs resolution time vs uptime are three different SLAs; vendors often hide behind "we hit response SLA" when resolution is what hurt you.
- **Credit-claim eligibility is rarely automatic.** You have to file the claim, with evidence, often within a 30-90 day window. This is why the SLA tracker in this skill flags `credit_claim_eligible: YES` — to remind the operator to actually file.

- Source: Shawn Robertson — practitioner writings on IT service management. Multiple talks at itSMF / HDI conferences (search "Shawn Robertson SLA practical guide").

## 7. ISO/IEC 20000-1:2018 — Service management system requirements

The formal standard backing ITIL practice. Section 8.3.3 (Service Level Management) specifies what your SLM process must include:

- Documented SLAs for each service
- Regular review intervals
- Performance against SLAs measured and reported
- Corrective action where SLAs are not met

When a vendor claims ISO 20000 certification, this is the section that backs that claim. Verify it in the audit report — don't trust the marketing page.

- Source: ISO/IEC 20000-1:2018. https://www.iso.org/standard/70636.html

## Operational recipe (from this canon)

When tracking vendor SLAs in the tool:

1. **Map the SLI** the vendor commits to (e.g., "monthly uptime percentage").
2. **Identify the SLA target** in the contract (e.g., 99.95%).
3. **Verify the measurement methodology** — vendor's status page, your own monitoring, or third-party (Pingdom, Datadog, StatusGator)? Self-reported is least trustworthy.
4. **Track breach count over 12 months** — repeated breaches indicate systemic issues, not bad luck.
5. **File credit claims within the contractual window** — otherwise the credit is forfeited regardless of breach.

The SLA compliance tracker tool flags eligibility but does not file claims automatically. That's a human-in-the-loop step by design.

## references/vendor_management_canon.md (inlined)

# Vendor Management — Canon

This reference distills the operating frameworks for ongoing third-party / vendor management. It is **not** a contract-negotiation guide (see `c-level-advisor/general-counsel-advisor`) and **not** a procurement-spend optimization guide (see sibling `procurement-optimizer`).

The canon spans seven authoritative sources spanning analyst research, formal standards, industry frameworks, and operator practice.

## 1. Gartner — Vendor Management & TPRM research

Gartner is the most-cited source for vendor segmentation models. Key concepts to internalize:

- **Strategic / Tactical / Operational vendor tiers** map roughly to tier-1 / tier-2 / tier-3 in this skill.
- **Vendor Performance Management (VPM)** vs Vendor Risk Management (VRM): performance is operational SLA + value tracking; risk is data / financial / regulatory exposure. Both belong in the VMO portfolio.
- Source: Gartner — *Magic Quadrant for IT Vendor Risk Management Solutions* (annual, since 2017). https://www.gartner.com/en/documents — search "IT Vendor Risk Management".

## 2. Shared Assessments — SIG and SIG-Lite

The **Standardized Information Gathering (SIG) Questionnaire** is the de-facto industry standard for vendor risk assessment. SIG-Lite is the abbreviated 200-question version used for low-and-medium-risk vendors; full SIG runs to ~1,800 questions.

- SIG Core domains: information security, privacy, business resilience, fourth-party management, compliance, asset management.
- The risk classifier in this skill uses a SIG-Lite-*ish* simplification — 4 vectors instead of 18 domains. For tier-1 critical vendors, the full SIG is appropriate.
- Source: Shared Assessments Program. https://sharedassessments.org/sig/

## 3. ISO/IEC 27036 — Information security for supplier relationships

A formal ISO standard (parts 1-4) covering the full lifecycle of supplier security relationships:

- **27036-1**: Overview and concepts
- **27036-2**: Common requirements (the workhorse part for vendor management)
- **27036-3**: ICT supply chain security
- **27036-4**: Cloud service customer/provider relationships

Useful when a vendor claims ISO27001 — the matching 27036 control set tells you what supplier-relationship clauses the auditor expected them to operate against.

- Source: ISO/IEC 27036 series. https://www.iso.org/standard/59648.html

## 4. NIST SP 800-161 (Rev. 1) — Cybersecurity Supply Chain Risk Management (C-SCRM)

The U.S. federal standard for supply-chain risk. Even commercial orgs use 800-161 as a checklist:

- 8 foundational practices (e.g., integrate C-SCRM into acquisition, use a risk-based approach, identify and protect critical assets).
- Detailed control overlays mapped to NIST SP 800-53 controls.
- Strong framework for **fourth-party** risk (vendors-of-your-vendors) — often where the actual breach originates (SolarWinds being the canonical example).

- Source: NIST SP 800-161 Rev. 1 (May 2022). https://nvlpubs.nist.gov/nistpubs/SpecialPublications/NIST.SP.800-161r1.pdf

## 5. Forrester — Third-Party Risk Management Wave

Forrester's TPRM Wave is the second-most-cited analyst source (after Gartner) and tends to be more practitioner-flavored:

- Forrester's framing: **continuous monitoring** beats point-in-time annual assessments. The SLA compliance tracker in this skill is built on this premise.
- Key metric Forrester pushes: **mean time to detect (MTTD)** for third-party incidents — most orgs are > 60 days, which is too long for tier-1 vendors.

- Source: Forrester — *The Forrester Wave: Third-Party Risk Management Platforms* (biennial). https://www.forrester.com/research/

## 6. ISACA — TPRM framework + COBIT 2019 alignment

ISACA (the auditor body behind CISM and COBIT) publishes a pragmatic TPRM framework that aligns to **COBIT 2019** controls:

- COBIT APO10 ("Managed Vendors") is the relevant process domain: vendor selection, contract management, performance, risk, and termination.
- ISACA's TPRM guidance is heavy on **audit evidence** — what artifacts to keep so a SOC2 / ISO27001 auditor can verify your TPRM is operating.

- Source: ISACA — *Third Party Risk Management Audit Program* + COBIT 2019. https://www.isaca.org/resources/cobit and https://www.isaca.org/bookstore

## 7. Vendr & Tropic — Industry SaaS-management reports (annual)

Two leading SaaS-management vendors publish annual reports that quantify the operational reality of SaaS sprawl. They're not academic, but they're the only source that benchmarks actual companies:

- **Vendr SaaS Trends Report** — typical company has 130-200 SaaS subscriptions, average 30% YoY growth in software spend, ~20% redundancy at large orgs. https://www.vendr.com/blog
- **Tropic State of SaaS Spend Report** — auto-renew traps cost the average mid-market company ~7% of total SaaS spend annually. https://www.tropicapp.io/resources
- Both reports emphasize: **the renewal date is too late** to start vendor review. Quarterly rolling review is the operating cadence to aim for.

## How this canon maps to the tools in this skill

| Tool | Primary canon |
|---|---|
| `vendor_scorer.py` | Gartner VPM + Vendr/Tropic operational benchmarks |
| `sla_compliance_tracker.py` | Forrester continuous monitoring + Atlassian/ITIL service level patterns (see `sla_design_patterns.md`) |
| `vendor_risk_classifier.py` | Shared Assessments SIG + ISO 27036 + NIST SP 800-161 |

When in doubt: SIG-Lite is the floor for tier-2 and -3 vendors; full SIG + ISO 27036 + 800-161 for tier-1.

## references/vendor_risk_anti_patterns.md (inlined)

# Vendor Risk Anti-Patterns — Lessons from Real Breaches

The strongest argument for serious TPRM discipline is post-mortems from real third-party-originated incidents. This reference catalogues seven canonical breaches and the operational anti-patterns each one demonstrates.

The point of this reference is **not** to scare. The point is: every one of these incidents had a vendor-management anti-pattern at its root, and most of them were avoidable with the discipline this skill enforces.

## 1. SolarWinds Orion (2020) — Fourth-party / supply-chain compromise

Russian state-aligned actors (UNC2452 / Cozy Bear) inserted backdoor code into the SolarWinds Orion software update pipeline. ~18,000 organizations installed the trojanized update; ~100 (including U.S. federal agencies and major enterprises) had follow-on intrusions.

**Anti-patterns demonstrated:**
- **No software supply-chain verification.** The orgs that installed the update never verified the integrity of the binary beyond "the vendor's update server said so."
- **Implicit trust in tier-1 monitoring vendor.** Orion was deployed with extraordinary network access; no one re-evaluated whether that access level was justified.
- **No fourth-party visibility.** SolarWinds' own dev pipeline was the actual breach point — most customers had never asked who SolarWinds' suppliers were.

Source: CISA Alert AA20-352A (Dec 2020). https://www.cisa.gov/news-events/cybersecurity-advisories/aa20-352a

## 2. Target / Fazio Mechanical (2013) — HVAC vendor pivot

The 40M-card Target breach originated through Fazio Mechanical Services, a refrigeration / HVAC vendor with billing-system access to Target's network. Attackers phished Fazio, used Fazio's credentials to access Target's vendor portal, and pivoted from there into the POS network.

**Anti-patterns demonstrated:**
- **Excessive vendor network access.** An HVAC vendor needed network access to a vendor portal — fine. But that network was not segmented from POS systems, which is the failure.
- **No vendor risk tier evaluation.** Fazio was probably classified as tier-3 (a maintenance vendor). But the **access** they had made them effectively tier-1.

**Lesson:** Risk tier ≠ business criticality. A janitorial vendor with badge-system access can be a tier-1 attack surface.

Source: U.S. Senate Commerce Committee Report (Mar 2014). https://www.commerce.senate.gov/services/files/24d3c229-4f2f-405d-b8db-a3a67f183883

## 3. NotPetya / M.E.Doc (2017) — Trusted update mechanism weaponized

The NotPetya malware was injected via the update mechanism of M.E.Doc, a Ukrainian tax-reporting software used by ~80% of Ukrainian businesses. Spillover damage hit Maersk, FedEx (TNT), Merck, Mondelez — total damages > $10 billion globally. Maersk alone reported ~$300M loss and a 10-day operational outage.

**Anti-patterns demonstrated:**
- **Trusted-update-channel assumption.** No one verified the signed updates from M.E.Doc — its update key had been compromised for months.
- **Geographic concentration without geographic diversification.** Maersk's exposure was through a Ukrainian subsidiary; the parent had no breakglass for losing 100% of that subsidiary's systems for two weeks.

**Lesson:** A vendor used by 80%+ of your local market is effectively a single point of failure.

Source: Wired's Maersk NotPetya retrospective by Andy Greenberg (Aug 2018). https://www.wired.com/story/notpetya-cyberattack-ukraine-russia-code-crashed-the-world/

## 4. Capital One (2019) — AWS misconfiguration via former employee

A former AWS employee exploited a Capital One server-side request forgery (SSRF) vulnerability to access 100M+ customer records held in S3. Total cost to Capital One: ~$190M in regulatory fines + settlement.

**Anti-patterns demonstrated:**
- **Shared-responsibility model misunderstood.** Capital One assumed AWS would catch the misconfiguration. AWS's model puts misconfiguration responsibility on the customer.
- **No third-party penetration testing of the cloud config.** A reasonably scoped TPRM-driven pen test would have caught the SSRF.

**Lesson:** Cloud vendor due diligence must include "what is **my** responsibility under their shared-responsibility model?" — not just "are they SOC2?"

Source: Capital One incident summary + OCC consent order (Aug 2020). https://occ.gov/news-issuances/news-releases/2020/nr-occ-2020-101.html

## 5. Verkada (2021) — Camera vendor super-admin compromise

A hacking group obtained super-admin credentials to Verkada, a cloud-based security-camera vendor. Result: live-feed access to 150,000 cameras across hospitals, prisons, schools, Tesla factories, and corporate offices. The credentials were apparently exposed in a public Jenkins server.

**Anti-patterns demonstrated:**
- **Super-admin tooling without MFA enforcement.** Verkada had a super-admin role that bypassed customer-tenant boundaries — and apparently wasn't MFA-enforced.
- **No customer-side visibility into vendor admin actions.** Customers had no way to detect that vendor super-admins had viewed their feeds.

**Lesson:** For any SaaS handling sensitive data, ask: "Do your engineers have super-admin access to my tenant? How is that access logged and how can I audit it?"

Source: Bloomberg reporting (Mar 2021). https://www.bloomberg.com/news/articles/2021-03-09/hackers-expose-tesla-jails-in-breach-of-150-000-security-cameras

## 6. Okta (2022) — Lapsus$ / Sitel third-party support compromise

The Lapsus$ group compromised a Sitel customer-support engineer who had remote-support tooling access to Okta tenant data. Window of access: ~5 days. Okta's initial public disclosure was widely criticized as too slow and underplayed.

**Anti-patterns demonstrated:**
- **Subcontractor-of-subcontractor risk.** Sitel was Okta's outsourced support; the compromised engineer was Sitel's. Most Okta customers had no idea Sitel existed.
- **Slow disclosure of vendor incidents to downstream customers.** Customers found out about the breach months after Okta became aware internally.

**Lesson:** Contractually require your tier-1 vendors to disclose incidents within 24-72 hours, not "when investigation completes." This is now standard in DPAs but often missing from older contracts.

Source: Okta's official Lapsus$ statement updates (Mar-Apr 2022). https://www.okta.com/blog/2022/03/updated-okta-statement-on-lapsus/

## 7. Log4Shell / log4j (2021) — Open-source dependency as a vendor

CVE-2021-44228 in the log4j Java logging library affected ~3 billion devices and embedded in tens of thousands of commercial vendor products. Most affected orgs had no idea log4j was in their supply chain because it was a transitive dependency of vendor SaaS, not a direct dependency.

**Anti-patterns demonstrated:**
- **Open-source dependencies treated as "not vendors."** They are. They have SLAs (effectively zero), have security disclosure processes (variable), and have maintainers who can disappear.
- **No SBOM (Software Bill of Materials) requested from vendors.** Customers couldn't tell which of their vendors were affected.

**Lesson:** Add an SBOM requirement to vendor contracts for tier-1 and tier-2 vendors. Without an SBOM, every new transitive CVE is a multi-week fire drill.

Source: CISA Apache Log4j Vulnerability Guidance. https://www.cisa.gov/news-events/news/apache-log4j-vulnerability-guidance

## Synthesis: The 7 vendor-risk anti-patterns to avoid

1. **Treat all vendors at the same tier.** Tier-1 vendors get quarterly review + full SIG. Tier-2 semi-annual. Tier-3 at renewal. Network-access privilege is the override — see Target.
2. **Annual review is enough.** It isn't. Continuous monitoring (Forrester) + quarterly QBR is the operating cadence.
3. **Trust the vendor security questionnaire without verification.** Ask for the SOC2 Type II report. Read the exceptions section. Verify cert validity dates.
4. **No break-glass plan for a tier-1 vendor.** If the vendor disappears tomorrow (acquisition, bankruptcy, NotPetya-class outage), what's the 72-hour plan? Document it before you need it.
5. **No offboarding checklist when vendor changes hands.** SolarWinds and Okta both demonstrate why you need a data-deletion + access-revocation runbook ready to execute.
6. **Ignore fourth parties.** Your vendors have vendors. For tier-1, ask: "Who are your top 5 subcontractors? Which ones have access to my data?"
7. **No SBOM for SaaS vendors.** When the next log4j-class CVE drops, you want to be able to query a list, not start an email thread.

The risk classifier in this skill catches most of these via the 4-vector classification, but the **mitigations** are the human-in-the-loop step. Use them.

## assets/vendor_catalog_template.md (inlined)

# Vendor Catalog Template

The vendor-management skill's three Python tools all read the same JSON shape (with some fields used by only one tool). This template gives you the schema, the 5-vendor sample, and quick-start instructions.

## Quick start

1. Copy the JSON below to `vendor_catalog.json` in your working directory.
2. Replace the sample vendors with your real catalog.
3. Run the three tools:

```bash
python scripts/vendor_scorer.py            --input vendor_catalog.json --profile saas       --output scorecard.md
python scripts/sla_compliance_tracker.py   --input sla_records.json                          --output sla_report.md
python scripts/vendor_risk_classifier.py   --input vendor_catalog.json --profile saas       --output risk_matrix.md
```

(SLA records are a separate file — see the SLA shape below.)

## Vendor catalog JSON schema

Each vendor in the catalog is one object in a top-level JSON array.

| Field | Type | Used by | Notes |
|---|---|---|---|
| `name` | string | all 3 | Display name |
| `category` | string | scorer, classifier | e.g., `identity`, `data-warehouse`, `crm`, `analytics` |
| `annual_spend` | number (USD) | scorer, classifier | Annualized total cost |
| `contract_end_date` | ISO 8601 string | (informational) | Useful for downstream sorting |
| `criticality` | enum | scorer, classifier | `tier-1` / `tier-2` / `tier-3` |
| `uptime_pct` | number (0-100) | scorer | Last 12 months |
| `support_response_hours_p90` | number | scorer | P90 first-response, hours |
| `incident_count_last_12m` | integer | scorer | Material incidents (not every page-fault) |
| `security_certs` | list of strings | scorer, classifier | See cert enum below |
| `renewal_terms` | enum | scorer | `auto-renew` / `manual-renew` / `evergreen` / `fixed-term` |
| `data_access` | list of strings | classifier | See data-access enum below |
| `break_glass_plan` | boolean | classifier | Do you have a documented backup plan? |

### Security cert enum

Use any combination of:

- `SOC2` (Type I)
- `SOC2-Type-II`
- `ISO27001`
- `HIPAA`
- `PCI-DSS`
- `FedRAMP`
- `GDPR-DPA`
- `CCPA`

### Data access enum

Use any combination of:

- `PHI` (Protected Health Information, HIPAA)
- `PII` (Personally Identifiable Information)
- `cardholder` (PCI scope)
- `source-code`
- `financial-records`
- `employee-records`
- `customer-emails`
- `logs-only`
- `no-customer-data`

## 5-vendor sample catalog

Copy this to `vendor_catalog.json`:

```json
[
  {
    "name": "Okta",
    "category": "identity",
    "annual_spend": 180000,
    "contract_end_date": "2026-09-30",
    "criticality": "tier-1",
    "uptime_pct": 99.91,
    "support_response_hours_p90": 4.5,
    "incident_count_last_12m": 3,
    "security_certs": ["SOC2-Type-II", "ISO27001", "FedRAMP", "GDPR-DPA"],
    "renewal_terms": "manual-renew",
    "data_access": ["PII", "employee-records"],
    "break_glass_plan": true
  },
  {
    "name": "Snowflake",
    "category": "data-warehouse",
    "annual_spend": 420000,
    "contract_end_date": "2027-01-15",
    "criticality": "tier-1",
    "uptime_pct": 99.97,
    "support_response_hours_p90": 2.0,
    "incident_count_last_12m": 1,
    "security_certs": ["SOC2-Type-II", "ISO27001", "HIPAA", "GDPR-DPA"],
    "renewal_terms": "fixed-term",
    "data_access": ["PII", "PHI", "financial-records"],
    "break_glass_plan": false
  },
  {
    "name": "LegacyCRM",
    "category": "crm",
    "annual_spend": 95000,
    "contract_end_date": "2026-06-30",
    "criticality": "tier-2",
    "uptime_pct": 98.20,
    "support_response_hours_p90": 38.0,
    "incident_count_last_12m": 11,
    "security_certs": ["SOC2"],
    "renewal_terms": "auto-renew",
    "data_access": ["PII", "customer-emails"],
    "break_glass_plan": false
  },
  {
    "name": "ChartingTool",
    "category": "analytics",
    "annual_spend": 8000,
    "contract_end_date": "2026-08-01",
    "criticality": "tier-3",
    "uptime_pct": 99.50,
    "support_response_hours_p90": 14.0,
    "incident_count_last_12m": 2,
    "security_certs": ["SOC2", "GDPR-DPA"],
    "renewal_terms": "evergreen",
    "data_access": ["logs-only"],
    "break_glass_plan": true
  },
  {
    "name": "BoutiqueQA",
    "category": "qa-services",
    "annual_spend": 220000,
    "contract_end_date": "2026-12-31",
    "criticality": "tier-3",
    "uptime_pct": 99.00,
    "support_response_hours_p90": 22.0,
    "incident_count_last_12m": 6,
    "security_certs": [],
    "renewal_terms": "auto-renew",
    "data_access": ["source-code", "PII"],
    "break_glass_plan": false
  }
]
```

## SLA records JSON schema

The SLA tracker takes a **separate** file (`sla_records.json`) where each record is one SLA per vendor (a vendor can have multiple).

| Field | Type | Notes |
|---|---|---|
| `vendor` | string | Must match the vendor catalog `name` |
| `sla_metric` | string | e.g., `uptime_pct`, `support_p90_response_hours`, `ticket_resolution_hours` |
| `target` | number | Contractual target |
| `actual_last_month` | number | Most recent month |
| `actual_last_quarter` | number | Trailing quarter |
| `breach_count_12m` | integer | Number of breach events in 12 months |

### Sample SLA records

```json
[
  {
    "vendor": "Okta",
    "sla_metric": "uptime_pct",
    "target": 99.99,
    "actual_last_month": 99.95,
    "actual_last_quarter": 99.91,
    "breach_count_12m": 3
  },
  {
    "vendor": "Snowflake",
    "sla_metric": "uptime_pct",
    "target": 99.9,
    "actual_last_month": 99.98,
    "actual_last_quarter": 99.97,
    "breach_count_12m": 1
  },
  {
    "vendor": "LegacyCRM",
    "sla_metric": "support_p90_response_hours",
    "target": 8.0,
    "actual_last_month": 36.0,
    "actual_last_quarter": 38.0,
    "breach_count_12m": 11
  },
  {
    "vendor": "ChartingTool",
    "sla_metric": "uptime_pct",
    "target": 99.5,
    "actual_last_month": 99.6,
    "actual_last_quarter": 99.5,
    "breach_count_12m": 0
  },
  {
    "vendor": "BoutiqueQA",
    "sla_metric": "ticket_resolution_hours",
    "target": 24.0,
    "actual_last_month": 30.0,
    "actual_last_quarter": 28.0,
    "breach_count_12m": 6
  }
]
```

## Tips for populating the catalog

- **Pull from your SaaS-management tool** (Vendr, Tropic, Zylo, BetterCloud) if you have one — it usually covers `name`, `category`, `annual_spend`, `contract_end_date`, `renewal_terms`.
- **Uptime & incidents** come from the vendor's status page archive or your monitoring tool (StatusGator, Datadog).
- **`data_access`** requires asking the vendor what data they actually touch. Don't guess — ask, and put it in writing.
- **`break_glass_plan: true`** should mean you have a **documented** 72-hour backup plan, not "we think we could figure it out."
- For tier-1 vendors, run the catalog quarterly. For tier-2, semi-annually. For tier-3, at renewal.

## scripts/sla_compliance_tracker.py (inlined — save as sla_compliance_tracker.py to run)

```python
#!/usr/bin/env python3
"""
sla_compliance_tracker.py — Per-vendor SLA compliance tracking.

Takes JSON of SLA records {vendor, sla_metric, target, actual_last_month,
actual_last_quarter, breach_count_12m}. Computes:
  - Compliance % vs target (last month, last quarter)
  - Trend classification (improving / stable / degrading)
  - Credit-claim eligibility flag (per typical SLA credit clauses)

Output: per-vendor compliance scorecard markdown with action items.

Stdlib only. Deterministic. No LLM calls.
"""

from __future__ import annotations

import argparse
import json
import sys
from dataclasses import dataclass
from enum import Enum
from pathlib import Path
from typing import Any


class Trend(str, Enum):
    IMPROVING = "improving"
    STABLE = "stable"
    DEGRADING = "degrading"


class ComplianceState(str, Enum):
    MET = "met"
    AT_RISK = "at-risk"
    BREACHED = "breached"


@dataclass
class SLAResult:
    vendor: str
    sla_metric: str
    target: float
    actual_last_month: float
    actual_last_quarter: float
    breach_count_12m: int
    compliance_month_pct: float
    compliance_quarter_pct: float
    state: ComplianceState
    trend: Trend
    credit_claim_eligible: bool
    action_items: list[str]


# A small library of typical SLA credit-claim thresholds.
# breach_count_12m >= 2  OR  actual_last_quarter < target by > 0.5pp  -> eligible.
# This is "SIG-Lite-ish" — operators tune per actual contract.
CREDIT_CLAIM_DELTA_PP = 0.5  # percentage points (or hours) below/above target


# Metrics where lower is better (response time, resolution hours, etc.).
# Anything else (uptime_pct, throughput, etc.) is "higher is better."
_LOWER_IS_BETTER_HINTS = (
    "response",
    "resolution",
    "latency",
    "hours",
    "minutes",
    "mttr",
    "time_to",
)


def _is_lower_better(sla_metric: str) -> bool:
    metric_lc = sla_metric.lower()
    return any(h in metric_lc for h in _LOWER_IS_BETTER_HINTS)


def _compute_compliance_pct(actual: float, target: float, lower_is_better: bool) -> float:
    """Compliance % capped at 100. Direction depends on metric semantics."""
    if target <= 0:
        return 100.0
    if lower_is_better:
        # actual <= target -> 100%. actual = 2*target -> 50%. actual = 4*target -> 25%.
        return round(min(100.0, (target / actual) * 100.0), 2) if actual > 0 else 100.0
    return round(min(100.0, (actual / target) * 100.0), 2)


def _classify_state(
    actual_last_quarter: float, target: float, lower_is_better: bool
) -> ComplianceState:
    if lower_is_better:
        if actual_last_quarter <= target:
            return ComplianceState.MET
        if actual_last_quarter <= target * 1.10:  # within 10% over
            return ComplianceState.AT_RISK
        return ComplianceState.BREACHED
    # higher is better
    if actual_last_quarter >= target:
        return ComplianceState.MET
    if actual_last_quarter >= target - 0.25:
        return ComplianceState.AT_RISK
    return ComplianceState.BREACHED


def _classify_trend(
    actual_last_month: float, actual_last_quarter: float, lower_is_better: bool
) -> Trend:
    delta = actual_last_month - actual_last_quarter
    # For lower-is-better metrics, a negative delta (smaller now) is improving.
    if lower_is_better:
        delta = -delta
    if delta > 0.1:
        return Trend.IMPROVING
    if delta < -0.1:
        return Trend.DEGRADING
    return Trend.STABLE


def _credit_eligible(
    actual_last_quarter: float,
    target: float,
    breach_count_12m: int,
    lower_is_better: bool,
) -> bool:
    if breach_count_12m >= 2:
        return True
    if lower_is_better:
        if actual_last_quarter > (target + CREDIT_CLAIM_DELTA_PP):
            return True
    else:
        if actual_last_quarter < (target - CREDIT_CLAIM_DELTA_PP):
            return True
    return False


def _build_action_items(
    state: ComplianceState,
    trend: Trend,
    credit_eligible: bool,
    breach_count_12m: int,
) -> list[str]:
    items: list[str] = []
    if credit_eligible:
        items.append("Open an SLA credit-claim ticket with the vendor's CSM.")
    if state == ComplianceState.BREACHED:
        items.append("Escalate to vendor exec sponsor. Request root-cause analysis.")
    if state == ComplianceState.AT_RISK and trend == Trend.DEGRADING:
        items.append("Schedule QBR within 30 days. Trend will breach if uncorrected.")
    if breach_count_12m >= 4:
        items.append(
            f"{breach_count_12m} breaches in 12 months — flag vendor as REVIEW in next scorecard."
        )
    if state == ComplianceState.MET and trend == Trend.IMPROVING and breach_count_12m == 0:
        items.append("No action required. Acknowledge in next vendor business review.")
    if not items:
        items.append("Monitor — no immediate action.")
    return items


def evaluate_sla(record: dict[str, Any]) -> SLAResult:
    target = float(record["target"])
    actual_month = float(record["actual_last_month"])
    actual_quarter = float(record["actual_last_quarter"])
    breach_count = int(record.get("breach_count_12m", 0))
    sla_metric = str(record["sla_metric"])
    lower_is_better = _is_lower_better(sla_metric)

    state = _classify_state(actual_quarter, target, lower_is_better)
    trend = _classify_trend(actual_month, actual_quarter, lower_is_better)
    eligible = _credit_eligible(actual_quarter, target, breach_count, lower_is_better)
    return SLAResult(
        vendor=str(record["vendor"]),
        sla_metric=sla_metric,
        target=target,
        actual_last_month=actual_month,
        actual_last_quarter=actual_quarter,
        breach_count_12m=breach_count,
        compliance_month_pct=_compute_compliance_pct(
            actual_month, target, lower_is_better
        ),
        compliance_quarter_pct=_compute_compliance_pct(
            actual_quarter, target, lower_is_better
        ),
        state=state,
        trend=trend,
        credit_claim_eligible=eligible,
        action_items=_build_action_items(state, trend, eligible, breach_count),
    )


# ---------- Markdown rendering ----------


def render_markdown(results: list[SLAResult]) -> str:
    lines: list[str] = []
    lines.append("# SLA Compliance Report")
    lines.append("")

    # Summary
    total = len(results)
    breached = sum(1 for r in results if r.state == ComplianceState.BREACHED)
    at_risk = sum(1 for r in results if r.state == ComplianceState.AT_RISK)
    eligible = [r for r in results if r.credit_claim_eligible]
    lines.append(
        f"**Summary:** {total} SLAs tracked · {breached} breached · {at_risk} at risk · "
        f"{len(eligible)} credit-claim eligible."
    )
    lines.append("")

    # Detail table
    lines.append("## Per-SLA Status")
    lines.append("")
    lines.append(
        "| Vendor | SLA Metric | Target | Last Month | Last Quarter | "
        "Compliance Q | State | Trend | Breaches 12m | Credit Eligible |"
    )
    lines.append(
        "|---|---|---|---|---|---|---|---|---|---|"
    )
    for r in results:
        lines.append(
            f"| {r.vendor} | {r.sla_metric} | {r.target} | {r.actual_last_month} | "
            f"{r.actual_last_quarter} | {r.compliance_quarter_pct}% | "
            f"{r.state.value} | {r.trend.value} | {r.breach_count_12m} | "
            f"{'YES' if r.credit_claim_eligible else 'no'} |"
        )
    lines.append("")

    # Action items
    lines.append("## Action Items")
    lines.append("")
    for r in results:
        lines.append(f"### {r.vendor} — {r.sla_metric}")
        for item in r.action_items:
            lines.append(f"- {item}")
        lines.append("")

    # Credit-claim shortlist
    if eligible:
        lines.append("## Credit-Claim Shortlist")
        lines.append("")
        lines.append("| Vendor | SLA | Target | Last Q | Breaches 12m |")
        lines.append("|---|---|---|---|---|")
        for r in eligible:
            lines.append(
                f"| {r.vendor} | {r.sla_metric} | {r.target} | {r.actual_last_quarter} | "
                f"{r.breach_count_12m} |"
            )
        lines.append("")

    return "\n".join(lines)


# ---------- Sample data ----------

SAMPLE_RECORDS: list[dict[str, Any]] = [
    {
        "vendor": "Okta",
        "sla_metric": "uptime_pct",
        "target": 99.99,
        "actual_last_month": 99.95,
        "actual_last_quarter": 99.91,
        "breach_count_12m": 3,
    },
    {
        "vendor": "Snowflake",
        "sla_metric": "uptime_pct",
        "target": 99.9,
        "actual_last_month": 99.98,
        "actual_last_quarter": 99.97,
        "breach_count_12m": 1,
    },
    {
        "vendor": "LegacyCRM",
        "sla_metric": "support_p90_response_hours",
        "target": 8.0,
        "actual_last_month": 36.0,
        "actual_last_quarter": 38.0,
        "breach_count_12m": 11,
    },
    {
        "vendor": "ChartingTool",
        "sla_metric": "uptime_pct",
        "target": 99.5,
        "actual_last_month": 99.6,
        "actual_last_quarter": 99.5,
        "breach_count_12m": 0,
    },
    {
        "vendor": "BoutiqueQA",
        "sla_metric": "ticket_resolution_hours",
        "target": 24.0,
        "actual_last_month": 30.0,
        "actual_last_quarter": 28.0,
        "breach_count_12m": 6,
    },
]


# ---------- CLI ----------


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Track per-vendor SLA compliance and flag credit-claim eligibility."
    )
    parser.add_argument("--input", type=Path, help="Path to JSON SLA records.")
    parser.add_argument("--output", type=Path, help="Path to write markdown report.")
    parser.add_argument(
        "--sample", action="store_true", help="Run against built-in sample SLA records."
    )
    args = parser.parse_args(argv)

    if not args.sample and not args.input:
        parser.error("provide --input or --sample")

    if args.sample:
        records = SAMPLE_RECORDS
    else:
        try:
            records = json.loads(args.input.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError) as exc:
            print(f"error reading {args.input}: {exc}", file=sys.stderr)
            return 2
        if not isinstance(records, list):
            print("input JSON must be a list of SLA record objects", file=sys.stderr)
            return 2

    results = [evaluate_sla(r) for r in records]
    md = render_markdown(results)

    if args.output:
        args.output.write_text(md, encoding="utf-8")
        print(f"wrote {args.output}")
    else:
        print(md)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
```

## scripts/vendor_risk_classifier.py (inlined — save as vendor_risk_classifier.py to run)

```python
#!/usr/bin/env python3
"""
vendor_risk_classifier.py — Classify third-party risk across 4 vectors.

Inspired by Shared Assessments SIG-Lite + NIST SP 800-161 supply chain risk.
Classifies each vendor as Critical / High / Medium / Low across:

  1. Data sensitivity      — PII / PHI / cardholder / source code access
  2. Financial exposure    — annual spend × tier multiplier
  3. Operational dependency — tier-1 + no break-glass = Critical
  4. Regulatory exposure   — industry profile drives weighting

Industry profile ({saas,fintech,healthcare,enterprise}) re-weights regulatory.

Output: risk matrix markdown + per-vendor mitigation recommendations.

Stdlib only. Deterministic. No LLM calls.
"""

from __future__ import annotations

import argparse
import json
import sys
from dataclasses import dataclass
from enum import Enum
from pathlib import Path
from typing import Any


class RiskLevel(str, Enum):
    LOW = "Low"
    MEDIUM = "Medium"
    HIGH = "High"
    CRITICAL = "Critical"


_LEVEL_RANK = {
    RiskLevel.LOW: 0,
    RiskLevel.MEDIUM: 1,
    RiskLevel.HIGH: 2,
    RiskLevel.CRITICAL: 3,
}


@dataclass
class RiskBreakdown:
    data_sensitivity: RiskLevel
    financial_exposure: RiskLevel
    operational_dependency: RiskLevel
    regulatory_exposure: RiskLevel


@dataclass
class RiskClassification:
    vendor: str
    category: str
    overall: RiskLevel
    breakdown: RiskBreakdown
    mitigations: list[str]


# ---------- Per-vector classifiers ----------


_DATA_SENSITIVITY_KEYS = {
    "PHI": RiskLevel.CRITICAL,
    "PII": RiskLevel.HIGH,
    "cardholder": RiskLevel.CRITICAL,
    "source-code": RiskLevel.HIGH,
    "financial-records": RiskLevel.HIGH,
    "employee-records": RiskLevel.HIGH,
    "customer-emails": RiskLevel.MEDIUM,
    "logs-only": RiskLevel.LOW,
    "no-customer-data": RiskLevel.LOW,
}


def classify_data_sensitivity(vendor: dict[str, Any]) -> RiskLevel:
    """Choose worst of declared data_access tags. Default Medium if unspecified."""
    tags = vendor.get("data_access") or []
    if not tags:
        return RiskLevel.MEDIUM
    levels = [_DATA_SENSITIVITY_KEYS.get(t, RiskLevel.MEDIUM) for t in tags]
    return max(levels, key=lambda lv: _LEVEL_RANK[lv])


def classify_financial_exposure(vendor: dict[str, Any]) -> RiskLevel:
    spend = float(vendor.get("annual_spend", 0))
    crit = str(vendor.get("criticality", "tier-3"))
    multiplier = {"tier-1": 1.5, "tier-2": 1.0, "tier-3": 0.6}.get(crit, 0.6)
    weighted = spend * multiplier
    if weighted >= 500_000:
        return RiskLevel.CRITICAL
    if weighted >= 150_000:
        return RiskLevel.HIGH
    if weighted >= 50_000:
        return RiskLevel.MEDIUM
    return RiskLevel.LOW


def classify_operational_dependency(vendor: dict[str, Any]) -> RiskLevel:
    crit = str(vendor.get("criticality", "tier-3"))
    has_breakglass = bool(vendor.get("break_glass_plan", False))
    if crit == "tier-1" and not has_breakglass:
        return RiskLevel.CRITICAL
    if crit == "tier-1":
        return RiskLevel.HIGH
    if crit == "tier-2" and not has_breakglass:
        return RiskLevel.HIGH
    if crit == "tier-2":
        return RiskLevel.MEDIUM
    return RiskLevel.LOW


_REGULATORY_PROFILE: dict[str, dict[str, RiskLevel]] = {
    # Per-profile, mapping of cert presence to risk reduction.
    # Worst case before mitigations:
    # healthcare requires HIPAA, fintech requires SOC2-Type-II + PCI-DSS (if cardholder).
    "saas": {},
    "fintech": {},
    "healthcare": {},
    "enterprise": {},
}


def classify_regulatory_exposure(
    vendor: dict[str, Any], profile: str
) -> RiskLevel:
    certs = set(vendor.get("security_certs") or [])
    data_tags = set(vendor.get("data_access") or [])

    if profile == "healthcare":
        if "PHI" in data_tags and "HIPAA" not in certs:
            return RiskLevel.CRITICAL
        if "PHI" in data_tags:
            return RiskLevel.HIGH
        if "PII" in data_tags and "SOC2-Type-II" not in certs:
            return RiskLevel.HIGH
        return RiskLevel.MEDIUM

    if profile == "fintech":
        if "cardholder" in data_tags and "PCI-DSS" not in certs:
            return RiskLevel.CRITICAL
        if "cardholder" in data_tags:
            return RiskLevel.HIGH
        if "SOC2-Type-II" not in certs and "ISO27001" not in certs:
            return RiskLevel.HIGH
        return RiskLevel.MEDIUM

    if profile == "enterprise":
        if "PII" in data_tags and "SOC2-Type-II" not in certs:
            return RiskLevel.HIGH
        if "SOC2" not in certs and "SOC2-Type-II" not in certs:
            return RiskLevel.MEDIUM
        return RiskLevel.LOW

    # saas (default)
    if "PII" in data_tags and "SOC2" not in certs and "SOC2-Type-II" not in certs:
        return RiskLevel.HIGH
    if "PII" in data_tags:
        return RiskLevel.MEDIUM
    return RiskLevel.LOW


def overall_risk(breakdown: RiskBreakdown) -> RiskLevel:
    # Overall = worst-of, with one nuance: two HIGH vectors -> CRITICAL.
    levels = [
        breakdown.data_sensitivity,
        breakdown.financial_exposure,
        breakdown.operational_dependency,
        breakdown.regulatory_exposure,
    ]
    worst = max(levels, key=lambda lv: _LEVEL_RANK[lv])
    high_count = sum(1 for lv in levels if lv == RiskLevel.HIGH)
    if worst == RiskLevel.HIGH and high_count >= 2:
        return RiskLevel.CRITICAL
    return worst


def build_mitigations(
    vendor: dict[str, Any], breakdown: RiskBreakdown, profile: str
) -> list[str]:
    mits: list[str] = []
    certs = set(vendor.get("security_certs") or [])
    data_tags = set(vendor.get("data_access") or [])

    if breakdown.data_sensitivity in {RiskLevel.HIGH, RiskLevel.CRITICAL}:
        mits.append(
            "Confirm data-processing addendum (DPA) is current. Require encryption at rest + in transit."
        )
    if breakdown.financial_exposure in {RiskLevel.HIGH, RiskLevel.CRITICAL}:
        mits.append(
            "Require liability cap parity (≥ 12 months of fees). Confirm insurance certificate on file."
        )
    if breakdown.operational_dependency == RiskLevel.CRITICAL:
        mits.append(
            "Document a 72-hour break-glass plan. Identify and pre-qualify a backup vendor."
        )
    if breakdown.regulatory_exposure == RiskLevel.CRITICAL:
        if profile == "healthcare" and "HIPAA" not in certs:
            mits.append("Block PHI access until HIPAA BAA is signed and certs verified.")
        if profile == "fintech" and "cardholder" in data_tags and "PCI-DSS" not in certs:
            mits.append("Block cardholder data until PCI-DSS AOC (Attestation) is on file.")
    if breakdown.regulatory_exposure in {RiskLevel.HIGH, RiskLevel.CRITICAL}:
        mits.append("Request most recent SOC2 Type II report; review exceptions section.")
    if not mits:
        mits.append("No critical mitigations required; routine annual review.")
    return mits


def classify_vendor(vendor: dict[str, Any], profile: str) -> RiskClassification:
    breakdown = RiskBreakdown(
        data_sensitivity=classify_data_sensitivity(vendor),
        financial_exposure=classify_financial_exposure(vendor),
        operational_dependency=classify_operational_dependency(vendor),
        regulatory_exposure=classify_regulatory_exposure(vendor, profile),
    )
    return RiskClassification(
        vendor=str(vendor.get("name", "Unknown")),
        category=str(vendor.get("category", "uncategorized")),
        overall=overall_risk(breakdown),
        breakdown=breakdown,
        mitigations=build_mitigations(vendor, breakdown, profile),
    )


# ---------- Markdown rendering ----------


def render_markdown(results: list[RiskClassification], profile: str) -> str:
    by_overall = sorted(
        results, key=lambda r: _LEVEL_RANK[r.overall], reverse=True
    )
    lines: list[str] = []
    lines.append(f"# Vendor Risk Matrix — `{profile}` profile")
    lines.append("")

    crit = [r for r in by_overall if r.overall == RiskLevel.CRITICAL]
    high = [r for r in by_overall if r.overall == RiskLevel.HIGH]
    lines.append(
        f"**Summary:** {len(crit)} Critical · {len(high)} High · "
        f"{sum(1 for r in by_overall if r.overall == RiskLevel.MEDIUM)} Medium · "
        f"{sum(1 for r in by_overall if r.overall == RiskLevel.LOW)} Low"
    )
    lines.append("")

    lines.append("## Risk Matrix")
    lines.append("")
    lines.append(
        "| Vendor | Category | Data | Financial | Operational | Regulatory | Overall |"
    )
    lines.append("|---|---|---|---|---|---|---|")
    for r in by_overall:
        b = r.breakdown
        lines.append(
            f"| {r.vendor} | {r.category} | {b.data_sensitivity.value} | "
            f"{b.financial_exposure.value} | {b.operational_dependency.value} | "
            f"{b.regulatory_exposure.value} | **{r.overall.value}** |"
        )
    lines.append("")

    lines.append("## Mitigations")
    lines.append("")
    for r in by_overall:
        lines.append(f"### {r.vendor} — {r.overall.value}")
        for m in r.mitigations:
            lines.append(f"- {m}")
        lines.append("")

    return "\n".join(lines)


# ---------- Sample data ----------

SAMPLE_VENDORS: list[dict[str, Any]] = [
    {
        "name": "Okta",
        "category": "identity",
        "annual_spend": 180_000,
        "criticality": "tier-1",
        "data_access": ["PII", "employee-records"],
        "security_certs": ["SOC2-Type-II", "ISO27001", "FedRAMP", "GDPR-DPA"],
        "break_glass_plan": True,
    },
    {
        "name": "Snowflake",
        "category": "data-warehouse",
        "annual_spend": 420_000,
        "criticality": "tier-1",
        "data_access": ["PII", "PHI", "financial-records"],
        "security_certs": ["SOC2-Type-II", "ISO27001", "HIPAA", "GDPR-DPA"],
        "break_glass_plan": False,
    },
    {
        "name": "LegacyCRM",
        "category": "crm",
        "annual_spend": 95_000,
        "criticality": "tier-2",
        "data_access": ["PII", "customer-emails"],
        "security_certs": ["SOC2"],
        "break_glass_plan": False,
    },
    {
        "name": "ChartingTool",
        "category": "analytics",
        "annual_spend": 8_000,
        "criticality": "tier-3",
        "data_access": ["logs-only"],
        "security_certs": ["SOC2", "GDPR-DPA"],
        "break_glass_plan": True,
    },
    {
        "name": "BoutiqueQA",
        "category": "qa-services",
        "annual_spend": 220_000,
        "criticality": "tier-3",
        "data_access": ["source-code", "PII"],
        "security_certs": [],
        "break_glass_plan": False,
    },
]


# ---------- CLI ----------


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Classify vendor risk across 4 vectors with industry profile tuning."
    )
    parser.add_argument("--input", type=Path, help="Path to JSON vendor catalog.")
    parser.add_argument(
        "--profile",
        choices=["saas", "fintech", "healthcare", "enterprise"],
        default="saas",
        help="Industry profile for regulatory weighting (default: saas).",
    )
    parser.add_argument("--output", type=Path, help="Path to write markdown risk matrix.")
    parser.add_argument(
        "--sample", action="store_true", help="Run against built-in 5-vendor sample."
    )
    args = parser.parse_args(argv)

    if not args.sample and not args.input:
        parser.error("provide --input or --sample")

    if args.sample:
        catalog = SAMPLE_VENDORS
    else:
        try:
            catalog = json.loads(args.input.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError) as exc:
            print(f"error reading {args.input}: {exc}", file=sys.stderr)
            return 2
        if not isinstance(catalog, list):
            print("input JSON must be a list of vendor objects", file=sys.stderr)
            return 2

    results = [classify_vendor(v, args.profile) for v in catalog]
    md = render_markdown(results, args.profile)

    if args.output:
        args.output.write_text(md, encoding="utf-8")
        print(f"wrote {args.output}")
    else:
        print(md)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
```

## scripts/vendor_scorer.py (inlined — save as vendor_scorer.py to run)

```python
#!/usr/bin/env python3
"""
vendor_scorer.py — Multi-dimensional 0-100 vendor scoring with industry profile tuning.

Scores each vendor across 5 weighted dimensions:
  1. Reliability   — uptime % + incident count
  2. Support       — P90 ticket response hours
  3. Security      — security certifications coverage
  4. Commercial    — renewal flexibility
  5. Strategic fit — criticality vs annual spend

Industry profiles ({saas,fintech,healthcare,enterprise}) re-weight the dimensions.
Output: ranked markdown scorecard with per-dimension breakdown + verdict (KEEP/REVIEW/REPLACE).

Stdlib only. Deterministic. No LLM calls.
"""

from __future__ import annotations

import argparse
import json
import sys
from dataclasses import dataclass, field
from enum import Enum
from pathlib import Path
from typing import Any


# ---------- Industry profile weights ----------

PROFILES: dict[str, dict[str, float]] = {
    "saas": {
        "reliability": 0.30,
        "support": 0.15,
        "security": 0.25,
        "commercial": 0.15,
        "strategic_fit": 0.15,
    },
    "fintech": {
        "reliability": 0.25,
        "support": 0.15,
        "security": 0.30,
        "commercial": 0.15,
        "strategic_fit": 0.15,
    },
    "healthcare": {
        "reliability": 0.25,
        "support": 0.15,
        "security": 0.35,
        "commercial": 0.10,
        "strategic_fit": 0.15,
    },
    "enterprise": {
        "reliability": 0.25,
        "support": 0.20,
        "security": 0.25,
        "commercial": 0.15,
        "strategic_fit": 0.15,
    },
}

CERT_VALUE: dict[str, int] = {
    "SOC2": 15,
    "SOC2-Type-II": 25,
    "ISO27001": 20,
    "HIPAA": 15,
    "PCI-DSS": 15,
    "FedRAMP": 20,
    "GDPR-DPA": 10,
    "CCPA": 5,
}

RENEWAL_SCORE: dict[str, int] = {
    "manual-renew": 100,
    "fixed-term": 80,
    "evergreen": 50,
    "auto-renew": 35,
}


# ---------- Data shape ----------


class Verdict(str, Enum):
    KEEP = "KEEP"
    REVIEW = "REVIEW"
    REPLACE = "REPLACE"


@dataclass
class DimensionBreakdown:
    reliability: float
    support: float
    security: float
    commercial: float
    strategic_fit: float

    def as_dict(self) -> dict[str, float]:
        return {
            "reliability": self.reliability,
            "support": self.support,
            "security": self.security,
            "commercial": self.commercial,
            "strategic_fit": self.strategic_fit,
        }


@dataclass
class ScoredVendor:
    name: str
    category: str
    annual_spend: float
    criticality: str
    overall: float
    verdict: Verdict
    dimensions: DimensionBreakdown
    notes: list[str] = field(default_factory=list)


# ---------- Per-dimension scoring (deterministic) ----------


def score_reliability(uptime_pct: float, incident_count: int) -> float:
    """Reliability = uptime_pct mapped to 0-100, penalized by incidents.

    99.95 uptime -> 95 points base. Each incident over 1 in the last 12m subtracts 5.
    """
    base = max(0.0, min(100.0, (uptime_pct - 95.0) * 20.0))  # 95.0 -> 0, 100.0 -> 100
    penalty = max(0, incident_count - 1) * 5
    return max(0.0, min(100.0, base - penalty))


def score_support(p90_hours: float) -> float:
    """Support = P90 ticket response hours mapped to 0-100.

    < 1h -> 100. 24h -> 50. 72h -> 0.
    """
    if p90_hours <= 1.0:
        return 100.0
    if p90_hours >= 72.0:
        return 0.0
    # Linear from (1, 100) to (72, 0)
    return max(0.0, min(100.0, 100.0 - ((p90_hours - 1.0) * 100.0 / 71.0)))


def score_security(certs: list[str], profile: str) -> float:
    """Security = sum of cert values, capped at 100. Healthcare/fintech demand more."""
    total = sum(CERT_VALUE.get(c, 0) for c in certs)
    # In healthcare and fintech, raw cert score is harder to max out
    if profile in {"healthcare", "fintech"}:
        total = total * 0.85
    return max(0.0, min(100.0, float(total)))


def score_commercial(renewal_terms: str) -> float:
    """Commercial = renewal flexibility. Manual renew > fixed-term > evergreen > auto-renew."""
    return float(RENEWAL_SCORE.get(renewal_terms, 50))


def score_strategic_fit(criticality: str, annual_spend: float) -> float:
    """Strategic fit = criticality vs spend alignment.

    Tier-1 paying < $50k -> 100 (high value, low cost).
    Tier-3 paying > $100k -> 20 (low value, high cost — kill candidate).
    """
    if criticality == "tier-1":
        if annual_spend < 50_000:
            return 100.0
        if annual_spend < 250_000:
            return 80.0
        return 60.0
    if criticality == "tier-2":
        if annual_spend < 25_000:
            return 90.0
        if annual_spend < 100_000:
            return 70.0
        return 50.0
    # tier-3
    if annual_spend < 10_000:
        return 70.0
    if annual_spend < 50_000:
        return 50.0
    return 20.0


def verdict_for(overall: float) -> Verdict:
    if overall >= 75:
        return Verdict.KEEP
    if overall >= 50:
        return Verdict.REVIEW
    return Verdict.REPLACE


def score_vendor(vendor: dict[str, Any], profile: str) -> ScoredVendor:
    weights = PROFILES[profile]
    rel = score_reliability(
        float(vendor.get("uptime_pct", 0.0)),
        int(vendor.get("incident_count_last_12m", 0)),
    )
    sup = score_support(float(vendor.get("support_response_hours_p90", 999.0)))
    sec = score_security(list(vendor.get("security_certs", [])), profile)
    com = score_commercial(str(vendor.get("renewal_terms", "auto-renew")))
    fit = score_strategic_fit(
        str(vendor.get("criticality", "tier-3")),
        float(vendor.get("annual_spend", 0.0)),
    )

    overall = (
        rel * weights["reliability"]
        + sup * weights["support"]
        + sec * weights["security"]
        + com * weights["commercial"]
        + fit * weights["strategic_fit"]
    )

    notes: list[str] = []
    if vendor.get("criticality") == "tier-1" and not vendor.get("security_certs"):
        notes.append("Tier-1 with no security certs — require SOC2-Type-II at renewal.")
    if vendor.get("renewal_terms") == "auto-renew" and float(vendor.get("annual_spend", 0)) > 50_000:
        notes.append("Auto-renew on $50k+ contract — renegotiate to manual-renew.")
    if int(vendor.get("incident_count_last_12m", 0)) >= 5:
        notes.append(
            f"{vendor['incident_count_last_12m']} incidents in 12m — request RCA + remediation plan."
        )

    return ScoredVendor(
        name=str(vendor.get("name", "Unknown")),
        category=str(vendor.get("category", "uncategorized")),
        annual_spend=float(vendor.get("annual_spend", 0.0)),
        criticality=str(vendor.get("criticality", "tier-3")),
        overall=round(overall, 1),
        verdict=verdict_for(overall),
        dimensions=DimensionBreakdown(
            reliability=round(rel, 1),
            support=round(sup, 1),
            security=round(sec, 1),
            commercial=round(com, 1),
            strategic_fit=round(fit, 1),
        ),
        notes=notes,
    )


# ---------- Markdown rendering ----------


def render_markdown(scored: list[ScoredVendor], profile: str) -> str:
    scored_sorted = sorted(scored, key=lambda s: s.overall, reverse=True)
    weights = PROFILES[profile]
    lines: list[str] = []
    lines.append(f"# Vendor Scorecard — `{profile}` profile")
    lines.append("")
    lines.append(
        f"Profile weights: reliability **{int(weights['reliability'] * 100)}%** · "
        f"support **{int(weights['support'] * 100)}%** · "
        f"security **{int(weights['security'] * 100)}%** · "
        f"commercial **{int(weights['commercial'] * 100)}%** · "
        f"strategic fit **{int(weights['strategic_fit'] * 100)}%**"
    )
    lines.append("")
    lines.append("## Ranked Scorecard")
    lines.append("")
    lines.append(
        "| Rank | Vendor | Category | Tier | Annual Spend | Overall | Verdict |"
    )
    lines.append("|---|---|---|---|---|---|---|")
    for i, sv in enumerate(scored_sorted, start=1):
        lines.append(
            f"| {i} | {sv.name} | {sv.category} | {sv.criticality} | "
            f"${sv.annual_spend:,.0f} | **{sv.overall}** | {sv.verdict.value} |"
        )
    lines.append("")

    lines.append("## Per-Dimension Breakdown")
    lines.append("")
    lines.append(
        "| Vendor | Reliability | Support | Security | Commercial | Strategic Fit |"
    )
    lines.append("|---|---|---|---|---|---|")
    for sv in scored_sorted:
        d = sv.dimensions
        lines.append(
            f"| {sv.name} | {d.reliability} | {d.support} | {d.security} | "
            f"{d.commercial} | {d.strategic_fit} |"
        )
    lines.append("")

    lines.append("## Verdict Summary")
    lines.append("")
    keep = [s for s in scored_sorted if s.verdict == Verdict.KEEP]
    review = [s for s in scored_sorted if s.verdict == Verdict.REVIEW]
    replace = [s for s in scored_sorted if s.verdict == Verdict.REPLACE]
    lines.append(f"- **KEEP ({len(keep)}):** " + (", ".join(s.name for s in keep) or "_none_"))
    lines.append(
        f"- **REVIEW ({len(review)}):** " + (", ".join(s.name for s in review) or "_none_")
    )
    lines.append(
        f"- **REPLACE ({len(replace)}):** " + (", ".join(s.name for s in replace) or "_none_")
    )
    lines.append("")

    flagged = [s for s in scored_sorted if s.notes]
    if flagged:
        lines.append("## Action Notes")
        lines.append("")
        for sv in flagged:
            lines.append(f"### {sv.name} ({sv.verdict.value} · {sv.overall})")
            for n in sv.notes:
                lines.append(f"- {n}")
            lines.append("")

    return "\n".join(lines)


# ---------- Sample data ----------


SAMPLE_CATALOG: list[dict[str, Any]] = [
    {
        "name": "Okta",
        "category": "identity",
        "annual_spend": 180_000,
        "contract_end_date": "2026-09-30",
        "criticality": "tier-1",
        "uptime_pct": 99.91,
        "support_response_hours_p90": 4.5,
        "incident_count_last_12m": 3,
        "security_certs": ["SOC2-Type-II", "ISO27001", "FedRAMP", "GDPR-DPA"],
        "renewal_terms": "manual-renew",
    },
    {
        "name": "Snowflake",
        "category": "data-warehouse",
        "annual_spend": 420_000,
        "contract_end_date": "2027-01-15",
        "criticality": "tier-1",
        "uptime_pct": 99.97,
        "support_response_hours_p90": 2.0,
        "incident_count_last_12m": 1,
        "security_certs": ["SOC2-Type-II", "ISO27001", "HIPAA", "GDPR-DPA"],
        "renewal_terms": "fixed-term",
    },
    {
        "name": "LegacyCRM",
        "category": "crm",
        "annual_spend": 95_000,
        "contract_end_date": "2026-06-30",
        "criticality": "tier-2",
        "uptime_pct": 98.20,
        "support_response_hours_p90": 38.0,
        "incident_count_last_12m": 11,
        "security_certs": ["SOC2"],
        "renewal_terms": "auto-renew",
    },
    {
        "name": "ChartingTool",
        "category": "analytics",
        "annual_spend": 8_000,
        "contract_end_date": "2026-08-01",
        "criticality": "tier-3",
        "uptime_pct": 99.50,
        "support_response_hours_p90": 14.0,
        "incident_count_last_12m": 2,
        "security_certs": ["SOC2", "GDPR-DPA"],
        "renewal_terms": "evergreen",
    },
    {
        "name": "BoutiqueQA",
        "category": "qa-services",
        "annual_spend": 220_000,
        "contract_end_date": "2026-12-31",
        "criticality": "tier-3",
        "uptime_pct": 99.00,
        "support_response_hours_p90": 22.0,
        "incident_count_last_12m": 6,
        "security_certs": [],
        "renewal_terms": "auto-renew",
    },
]


# ---------- CLI ----------


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Score vendors 0-100 across 5 dimensions with industry profile tuning."
    )
    parser.add_argument("--input", type=Path, help="Path to JSON vendor catalog.")
    parser.add_argument(
        "--profile",
        choices=sorted(PROFILES.keys()),
        default="saas",
        help="Industry profile to use for dimension weighting (default: saas).",
    )
    parser.add_argument("--output", type=Path, help="Path to write markdown scorecard.")
    parser.add_argument(
        "--sample",
        action="store_true",
        help="Run against built-in 5-vendor sample catalog.",
    )
    args = parser.parse_args(argv)

    if not args.sample and not args.input:
        parser.error("provide --input or --sample")

    if args.sample:
        catalog = SAMPLE_CATALOG
    else:
        try:
            catalog = json.loads(args.input.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError) as exc:
            print(f"error reading {args.input}: {exc}", file=sys.stderr)
            return 2
        if not isinstance(catalog, list):
            print("input JSON must be a list of vendor objects", file=sys.stderr)
            return 2

    scored = [score_vendor(v, args.profile) for v in catalog]
    md = render_markdown(scored, args.profile)

    if args.output:
        args.output.write_text(md, encoding="utf-8")
        print(f"wrote {args.output}")
    else:
        print(md)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
```
