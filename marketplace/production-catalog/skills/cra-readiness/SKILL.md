---
name: cra-readiness
description: 'Use when a company selling software, connected devices or firmware in the EU asks whether the Cyber Resilience Act (CRA, Regulation 2024/2847) applies, must report an actively exploited vulnerability or incident under Article 14 (24h/72h deadlines), classify products, pick a conformity route or support period, check an SBOM, or get to CE marking by December 2027. Four deterministic scripts with cited articles.'
argument-hint: "[product inventory CSV | event log CSV | Annex I assessment CSV | SBOM JSON]"
license: MIT
metadata:
  version: 1.0.0
  build_pattern: "Four deterministic stdlib scripts with blocking exit codes (scope + class + route classifier, Article 14 reporting clock, Annex I/II/VII completeness gate, SBOM floor check); every rule cites Regulation (EU) 2024/2847, checked against the Official Journal text, Implementing Regulation (EU) 2025/2392 and Commission guidance C(2026) 5252"
  distinct_from: "eu-ai-act-specialist (AI Act); information-security-manager-iso27001 and isms-audit-expert (management systems, not product law); mdr-745-specialist (medical devices, which the CRA excludes); cmmc-readiness (US defence); compliance-os (multi-framework orchestration without CRA)"
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `references/essential_requirements_and_evidence.md`
- `references/reporting_article14.md`
- `references/scope_classes_and_routes.md`
- `assets/article14_runbook.md`
- `assets/assessment.example.csv`
- `assets/events.example.csv`
- `assets/inventory.example.csv`
- `assets/sbom.example.cdx.json`
- `scripts/annex_i_gap_check.py`
- `scripts/art14_report_clock.py`
- `scripts/cra_scope_classifier.py`
- `scripts/sbom_check.py`

Save the scripts together in one folder before running them.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.

- `agents/*.md` — EXCLUDED: not referenced by the skill text; not bundled.
- `commands/*.md` — EXCLUDED: not referenced by the skill text; not bundled.
- `.claude-plugin/` — EXCLUDED: harness manifest; not bundled.
- `README.md (plugin)` — EXCLUDED: not referenced by the skill text; not bundled.


# CRA Readiness

> **Portability:** 4 stdlib scripts, no network, nothing submitted anywhere. Fill CSVs, run, keep the output with the technical documentation.
> **Not legal advice and not a conformity assessment.** The manufacturer signs the declaration; on routes B+C and H a notified body decides.

The CRA has two clocks. **Article 14 reporting has applied since 11 September
2026** to every in-scope product on the EU market, including ones shipped years
ago. **Everything else applies from 11 December 2027** (Art 71(2)). Teams fail in
predictable ways: nobody can say when they became "aware", class I products are
planned on self-assessment while no harmonised standard is cited, a five-year
support period is set for a router people keep for eight, and the SBOM lists
packages but not what the product depends on.

## Workflow

```bash
# 1 - Scope: which products, which class, which route, which CSIRT?
python3 the `scripts/cra_scope_classifier.py` section below --inventory assets/inventory.example.csv
# 2 - Report: is any Article 14 report due or overdue right now?
python3 the `scripts/art14_report_clock.py` section below --events assets/events.example.csv
# 3 - Conformity: can we sign the EU declaration of conformity?
python3 the `scripts/annex_i_gap_check.py` section below --assessment assets/assessment.example.csv
python3 the `scripts/sbom_check.py` section below --sbom assets/sbom.example.cdx.json
```

Run step 2 first whenever a vulnerability or incident is live: it is the only
step with a 24-hour deadline. `--list-categories`, `--list` and `--template`
print the Annex III/IV categories and the 39 assessment ids.

## The gates block on (exit 4)

1. A conformity route the class does not allow (class I on module A without full harmonised standards; class II or critical on A) — Art 32.
2. A support period under five years when the product is used for five or more — Art 13(8).
3. No Member State to route Article 14 reports to — Art 14(7).
4. An Article 14 report past its deadline, or an event with no recorded awareness time — Art 14(2), 14(4).
5. An Annex I requirement NOT MET, or NA on one that applies to every product (all of Part II) — Annex I.
6. An SBOM that is not CycloneDX/SPDX JSON, names no product, or has no top-level dependencies — Annex I Part II(1).

## Hard rules

- **Unassessed is not MET.** The gap check refuses a file that skips any of the 39 ids.
- **The clock runs from awareness, and you prove awareness.** No timestamp means the clock runs from detection.
- **Legacy is not exempt from reporting.** Products placed before 11 Dec 2027 owe Article 14 even unmodified, and after their support period ends (Art 69(3); Commission guidance).
- **Late is still owed.** Micro and small enterprises escape fines for a missed 24-hour early warning (Art 64(10)(a)), not the report.
- **Cite the article.** Every class, route and deadline call names its paragraph; borderline categories go to the notified body or authority, with Implementing Regulation (EU) 2025/2392 open.
- **Never submit for the user.** The scripts prepare; a named person submits on the SRP and signs the declaration.

## Scripts

| Script | Role | Exit codes |
|---|---|---|
| the `scripts/cra_scope_classifier.py` section below | Scope (Art 2), role (Arts 19-22, 24), class (Art 7-8, Annex III/IV), routes (Art 32), legacy (Art 69), support period (Art 13(8)), reporting CSIRT (Art 14(7)) | 0 clear · 2 findings · 3 bad input · 4 blocked |
| the `scripts/art14_report_clock.py` section below | 24h / 72h / 14-day / one-month deadlines, content per report, user notice | 0 on time · 2 open · 3 · 4 overdue |
| the `scripts/annex_i_gap_check.py` section below | 39 ids across Annex I Parts I-II, Annex VII, Annex II; NA rules; evidence | 0 ready · 2 gaps · 3 · 4 blocked |
| the `scripts/sbom_check.py` section below | CycloneDX/SPDX JSON, primary component, top-level dependencies, versions, purl/CPE coverage | 0 pass · 2 · 3 · 4 fail |

All support `--help`, `--sample` and `--output json`.

## References and assets

- the `references/reporting_article14.md` section below — dates, triggers, the three clocks, CSIRT routing, legacy products, penalties (7 sources)
- the `references/scope_classes_and_routes.md` section below — scope and exclusions, roles, Annex III/IV, Art 32 routes, support period (6 sources)
- the `references/essential_requirements_and_evidence.md` section below — every Annex I/II/VII item with typical evidence, retention periods, standards status (8 sources)
- the `assets/article14_runbook.md` section below — standing set-up and per-event record for the SRP
- the `assets/inventory.example.csv` section below, the `assets/events.example.csv` section below, the `assets/assessment.example.csv` section below, the `assets/sbom.example.cdx.json` section below — input formats

## references/essential_requirements_and_evidence.md (inlined)

# Essential requirements and the evidence an assessor asks for

Maps every id in `annex_i_gap_check.py` to its source and to the evidence that
usually closes it. The evidence column is practice, not law 🔴; the requirement
column is 🟢 Regulation (EU) 2024/2847.

## Annex I Part I — properties of the product

Applied "on the basis of the cybersecurity risk assessment referred to in
Article 13(2) and where applicable" 🟢. A requirement you mark not applicable needs
a justification in the technical documentation 🟢 (Art 13(4)).

| Id | Requirement | Typical evidence |
|---|---|---|
| P1-1 | Cybersecurity level appropriate to the risks | Risk assessment (Art 13(2)-(3)), threat model |
| P1-2a | No known exploitable vulnerabilities at release | Release-gate scan against the SBOM, triage log for every open CVE |
| P1-2b | Secure by default, reset to original state | Default-config review, first-boot credential handling, factory-reset test |
| P1-2c | Security updates, automatic by default with opt-out and postponement | Update architecture doc, opt-out UI, notification test |
| P1-2d | Protection from unauthorised access; report possible unauthorised access | AuthN/AuthZ design, brute-force tests, access-failure logging |
| P1-2e | Confidentiality, state-of-the-art encryption at rest and in transit | Crypto inventory, TLS config scan, key management |
| P1-2f | Integrity of data, commands, programs, configuration; report corruption | Secure boot / code signing, config integrity checks |
| P1-2g | Data minimisation | Data inventory per function (shared with the GDPR record) |
| P1-2h | Availability of essential functions, DoS resilience | Load/DoS tests, degraded-mode behaviour |
| P1-2i | Minimise impact on other devices' and networks' availability | Rate limits, retry/backoff design |
| P1-2j | Limit attack surface incl. external interfaces | Port/service inventory, debug interfaces disabled |
| P1-2k | Exploitation mitigation | Compiler hardening, ASLR/DEP/stack protection, sandboxing |
| P1-2l | Record and monitor internal activity, user opt-out | Security event log spec |
| P1-2m | Secure, easy permanent data removal; secure transfer | Wipe procedure, verification test |

## Annex I Part II — vulnerability handling

No "where applicable": every in-scope product, for the whole support period 🟢.

| Id | Requirement | Typical evidence |
|---|---|---|
| P2-1 | Identify components; machine-readable SBOM, at least top-level dependencies | SBOM per release + `sbom_check.py` PASS |
| P2-2 | Remediate without delay; security updates separate where feasible | Patch SLA by severity, release notes split |
| P2-3 | Regular security testing and review | Pen-test reports, SAST/DAST in CI |
| P2-4 | Publicly disclose fixed vulnerabilities after the update | Published advisories (CSAF recommended 🔴) |
| P2-5 | Coordinated vulnerability disclosure policy, enforced | Published CVD policy (ISO/IEC 29147 and 30111 shape it 🔴) |
| P2-6 | Contact address for vulnerability reports | security.txt (RFC 9116), PSIRT mailbox |
| P2-7 | Secure update distribution | Signed updates, delivery channel threat model |
| P2-8 | Updates without delay, free of charge, with advisories | Update policy, advisory template |

## Annex VII — technical documentation (keep 10 years, Art 13(13))

| Id | Content |
|---|---|
| TD-1 | General description: purpose, software versions, hardware photos, Annex II info |
| TD-2 | Design, development, production; vulnerability handling incl. SBOM, CVD policy, contact, update distribution |
| TD-3 | Cybersecurity risk assessment |
| TD-4 | Basis for the support period (Art 13(8)) |
| TD-5 | Standards, common specifications or schemes applied, or the solutions used instead |
| TD-6 | Test reports against Annex I Parts I and II |
| TD-7 | Copy of the EU declaration of conformity |
| TD-8 | SBOM on reasoned request of a market surveillance authority |

## Annex II — user information (keep 10 years or the support period, Art 13(18))

UI-1 manufacturer contact · UI-2 vulnerability single point of contact and CVD
policy location · UI-3 product identification · UI-4 intended purpose and
security properties · UI-5 foreseeable risk circumstances · UI-6 DoC address ·
UI-7 type of support and **end date of the support period** · UI-8 instructions
(secure commissioning, effect of changes, installing updates, secure
decommissioning, turning off automatic updates, integrator information) · UI-9
SBOM location if shared.

## Retention periods 🟢

| What | How long | Article |
|---|---|---|
| Each security update | 10 years after issue, or rest of support period if longer | 13(9) |
| Technical documentation and DoC | 10 years after placing on the market, or support period if longer | 13(13) |
| Annex II user information | same | 13(18) |

## Standards

No CRA harmonised standard is cited in the OJ as of 26 November 2026 🟡 (two
trackers checked 21 and 26 Nov 2026; re-check the list). CEN and CENELEC
ratified **EN 40000-1-1** and **EN 40000-1-2** in November 2026, but a ratified
EN is not a cited one: presumption starts only with the OJ reference
(Regulation (EU) No 1025/2012, Art 10(6)) 🟢. CEN's project record reportedly
marks EN 40000-1-2 "no citation expected" under the CRA 🟡, and prEN 40000-1-3
(vulnerability handling) was in formal vote in November 2026 🟡. The Commission
amended standardisation request M/606 on 10 November 2026 to extend some
deadlines; sources disagree on whether by one or three months 🔴. Until a
citation appears, use the ratified ENs, drafts and established standards as
evidence of "solutions adopted" (TD-5): EN 18031-1/-2/-3 (RED delegated act,
radio equipment), IEC 62443-4-1/-4-2 (industrial), ETSI EN 303 645 (consumer IoT),
ISO/IEC 29147 and 30111 (disclosure and handling). Mapping them is evidence, not
a presumption of conformity 🟢 (presumption only from cited harmonised standards,
Art 27(1)).

## Sources

1. Regulation (EU) 2024/2847, Art 13, Art 27, Art 28, Art 31; Annexes I, II, VII — https://eur-lex.europa.eu/eli/reg/2024/2847/oj/eng
2. European Commission, guidance on the application of the CRA, Annex to C(2026) 5252, 27 July 2026 (one tracker cites it as C/2026/6013; same date, verify the number on EUR-Lex)
3. ISO/IEC 29147:2018 Vulnerability disclosure; ISO/IEC 30111:2019 Vulnerability handling processes
4. RFC 9116, *A File Format to Aid in Security Vulnerability Disclosure* (security.txt), 2022
5. OASIS CSAF 2.0 (Common Security Advisory Framework), 2022
6. BSI TR-03183-2, *Cyber Resilience Requirements for Manufacturers and Products, Part 2: Software Bill of Materials*
7. NTIA, *The Minimum Elements For a Software Bill of Materials*, July 2021
8. ETSI EN 303 645 (consumer IoT); IEC 62443-4-1 and 4-2; EN 18031 series
9. cyberresilienceact.eu, *State of play* (updated November 2026); Cenitia, *CRA harmonised standards OJEU tracker* (checked 21 Nov 2026); Grecta, *CRA standards EN 40000-1-1 and EN 40000-1-2 have landed* (19 Nov 2026) — secondary, used for the standards status

## references/reporting_article14.md (inlined)

# Article 14 reporting: what is live since 11 September 2026

Reporting is the only CRA duty already in force for most manufacturers, and it
reaches products shipped years before the CRA existed. Everything here is from
Regulation (EU) 2024/2847 unless marked otherwise.

Confidence: 🟢 regulation text · 🟡 Commission guidance or ENISA (non-binding, official) · 🔴 our reading, check with counsel

## Dates

| Date | What applies | Source |
|---|---|---|
| 10 Dec 2024 | Regulation in force | 🟢 Art 71(1); OJ L 2024/2847 of 20.11.2024 |
| 11 Jun 2026 | Notified bodies regime (Chapter IV, Arts 35-51) | 🟢 Art 71(2) |
| **11 Sep 2026** | **Article 14 reporting** | 🟢 Art 71(2) |
| 11 Dec 2027 | Everything else, incl. Annex I, conformity, CE marking, Art 24 stewards | 🟢 Art 71(2) |
| 11 Jun 2028 | End of validity for certificates issued under other cybersecurity acts | 🟢 Art 69(1) |

ENISA launched the Single Reporting Platform (SRP) on 11 September 2026 at
`portal.cra-srp.enisa.europa.eu` as an "initial operating capability", with more
functions to follow 🟢 (ENISA press release of that date). Reports written in
July 2026 that the SRP would not be live are superseded. At launch it
had no API, an English-only interface and no voluntary-report flow 🔴 (third-party
onboarding reports; verify on the portal).

## What must be reported

| Event | Trigger | Recipient | Source |
|---|---|---|---|
| Actively exploited vulnerability | "reliable evidence that a malicious actor has exploited" it in a system without permission | CSIRT designated as coordinator + ENISA, simultaneously, via the SRP | 🟢 Art 3(42), Art 14(1) |
| Severe incident having an impact on the security of the product | affects or could affect protection of sensitive or important data or functions, or led or could lead to malicious code in the product or the user's network | same | 🟢 Art 14(3), 14(5) |

Not reportable: a vulnerability found by good-faith testing, or a component
flaw with no evidence of exploitation in your product 🟢 (Art 3(42); recital 67)
🟡 (guidance: a third-party component flaw is reportable only if exploited in the
manufacturer's product). Handle those under Annex I Part II and, for components,
tell the maintainer (Art 13(6)). Voluntary reporting covers near misses and
non-exploited vulnerabilities 🟢 (Art 15).

## The three clocks

| Report | Vulnerability (Art 14(2)) | Severe incident (Art 14(4)) |
|---|---|---|
| Early warning | 24 h from awareness; Member States where the product is available | 24 h; plus whether unlawful or malicious acts are suspected |
| Notification | 72 h from awareness; product, nature of the exploit, corrective and user measures, sensitivity | 72 h; nature, initial assessment, measures, sensitivity |
| Final report | **14 days after a corrective or mitigating measure is available**; description, severity, impact, malicious actor info, update details | **one month after the incident notification**; detailed description, severity, impact, threat type or root cause, mitigation |

Users: after awareness, inform impacted users, and where appropriate all users,
of the event and the measures they can take, in a structured machine-readable
format where appropriate. If you don't, the CSIRT may 🟢 (Art 14(8)).

**When does "aware" start?** 🟡 The Commission guidance (Annex to C(2026) 5252,
27 July 2026) treats a manufacturer as aware once a prompt initial assessment
gives a reasonable degree of certainty. The SRP does not record that moment, so
your triage log is the evidence. 🔴 A market surveillance authority could argue
from first detection if the triage was slow or undocumented; `art14_report_clock.py`
runs from detection when no awareness time is logged for that reason.

## Where reports go (Art 14(7))

The SRP endpoint of the CSIRT coordinator in the Member State of your **main
establishment** in the Union. Without one: the Member State of the authorised
representative, then the importer, then the distributor, then the one with most
users 🟢. Later reports may go to the same CSIRT as the first 🟢. 🔴 The SRP's
"Assigned Representative" account role is not the Art 18 authorised representative.

## Legacy products

Products placed on the market before 11 December 2027 owe nothing else under
the CRA unless substantially modified, **but Article 14 applies to them** 🟢
(Art 69(2)-(3)). 🟡 Per the guidance the duty is not retroactive: exploitation
known before 11 September 2026 is not reportable, and it continues after the
support period ends. 🔴 That last point surprises teams with end-of-life fleets.
Keep a contact route and triage for every product still in the field.

## Penalties and the SME carve-out

Breaching Art 13 or 14: up to EUR 15 000 000 or 2.5 % of worldwide annual
turnover, whichever is higher 🟢 (Art 64(2)). Micro and small enterprises cannot
be fined for missing the **24-hour early warning** (Art 14(2)(a), 14(4)(a)), and
open-source stewards cannot be fined at all 🟢 (Art 64(10)). The early warning is
still owed; only the fine is excluded.

## Pending changes to watch

- The **Digital Omnibus** (COM(2025) 837, 19 Nov 2025) would create one incident
  reporting entry point across GDPR, NIS2, DORA and CER. The Council's mandate
  (Coreper, 21 Oct 2026) replaces the EU-level point with a national entry point
  per Member State and adds a NIS2 clause treating a CRA severe-incident
  notification as meeting NIS2 Art 23(4) information requirements 🟡
  (regreportingdesk.com, diesec.com). It is not adopted: Parliament's committee
  vote is expected in early 2027. It does not change CRA Art 14 deadlines.
- The Art 14(10) implementing act on notification format and procedure had not
  been adopted as of 26 Nov 2026 🟡 (no adoption found in the trackers below).
  Use the SRP's own forms until it is.

## Delayed dissemination: Delegated Regulation (EU) 2026/881

Adopted 11 Dec 2025 under Art 14(9), published OJ L 20.4.2026, in force on the
twentieth day after publication (10 May 2026) 🟢 (Art 6). It governs when the
CSIRT that first receives your notification may hold it back from other CSIRTs
and market surveillance authorities. It does not change your 24h/72h/14-day
clock. The CSIRT decides, at its discretion, for no longer than strictly
necessary; there is no fixed maximum 🟢 (Art 3, recital 1). Grounds 🟢:

- Art 3(a): you expect a mitigation within 72 hours. If none arrives, the CSIRT
  must disseminate. Put the expected fix date in the early warning: it is the
  fact that opens this ground.
- Art 3(b)-(c): the details would let someone build an exploit, or partial
  sharing is enough for other CSIRTs to act; full release once a mitigation exists.
- Art 3(d): a coordinated disclosure through a trusted intermediary, released
  when delay is no longer needed and the parties consent.
- Art 4: a specific receiving CSIRT has had a confidentiality incident or lacks
  capability. Art 5: the SRP itself has had a confidentiality incident, until
  ENISA reports it restored.

🔴 You cannot ask for a delay as of right; a manufacturer that wants one should
say why in the notification and keep the CSIRT's answer with the report.

## Sources

1. Regulation (EU) 2024/2847, OJ L 2024/2847, 20.11.2024 — https://eur-lex.europa.eu/eli/reg/2024/2847/oj/eng (Arts 3, 14, 15, 16, 64, 69, 71)
2. European Commission, *Commission guidance on the application of the CRA*, Annex to C(2026) 5252, 27 July 2026 — https://digital-strategy.ec.europa.eu/en/library/commission-publishes-new-guidance-support-timely-cyber-resilience-act-implementation
3. ENISA, *The CRA Single Reporting Platform is launched*, 11 September 2026 — https://www.enisa.europa.eu/news/the-cra-single-reporting-platform-is-launched
4. ENISA, SRP FAQ — https://www.enisa.europa.eu/topics/product-security/vulnerability-services/eu-incident-response-and-cyber-crisis-management/single-reporting-platform-srp/frequently-asked-questions
5. Directive (EU) 2022/2555 (NIS2), Arts 6 and 12 — definitions of incident and near miss, CSIRT coordinators
6. European Commission, Digital Omnibus proposal COM(2025) 837, 19 November 2025; Council mandate 21 October 2026 (Council doc 14756/26), as summarised by regreportingdesk.com (Nov 2026) and diesec.com (27 Oct 2026)
7. cyberresilienceact.eu, *CRA reporting: 24h, 72h & 14-day deadlines* — SRP field limits and launch constraints (independent, verify)
8. Commission Delegated Regulation (EU) 2026/881 of 11 December 2025 (Art 14(9)), OJ L 20.4.2026 — https://eur-lex.europa.eu/eli/reg_del/2026/881/oj (read via the OJ PDF copy at ibf-solutions.com)

## references/scope_classes_and_routes.md (inlined)

# Scope, classes and conformity routes

What `cra_scope_classifier.py` decides, and the article behind each decision.

Confidence: 🟢 regulation text · 🟡 Commission guidance or implementing act · 🔴 our reading, check with counsel or a notified body

## 1. Is it in scope?

A **product with digital elements** is software or hardware plus its remote data
processing solutions, including components placed on the market separately 🟢
(Art 3(1)). It is in scope if its intended purpose or reasonably foreseeable use
includes a direct or indirect logical or physical data connection to a device or
network 🟢 (Art 2(1)), and it is made available in the course of a commercial
activity, paid or free 🟢 (Art 3(22)).

**Excluded** 🟢: medical devices (Reg 2017/745) and IVDs (Reg 2017/746) (Art 2(2));
vehicles under Reg 2019/2144 (Art 2(2)); products certified under Reg 2018/1139,
civil aviation (Art 2(3)); marine equipment, Dir 2014/90/EU (Art 2(4)); identical
spare parts (Art 2(6)); products developed or modified exclusively for national
security or defence, or designed to process classified information (Art 2(7)).

🔴 **Medical device makers:** the MDR device is out, but your portfolio is not.
A companion app, gateway, cloud console or wellness wearable that is *not* itself
a medical device is in scope, and Annex III class I item 19 explicitly captures
health-monitoring wearables that the MDR/IVDR do not cover. The excluded device
still owes MDR Annex I §17.2/§17.4 cybersecurity (MDCG 2019-16).

**Remote data processing** is part of the product when it is done at a distance,
the product could not perform one of its functions without it, and the
manufacturer designed it or had it designed 🟢 (Art 3(2)) 🟡 (guidance: three
cumulative conditions; a third-party SaaS integrated into the product is
generally a third-party component under Art 13(5)). Pure SaaS is outside the CRA
and inside NIS2.

**Open source** 🟡: FOSS not monetised by its publisher is not placed on the
market. Charging for it or for binaries, making personal-data processing a
condition of use for non-security purposes, or reserving releases or security
updates to payers brings it in. Separate optional paid services and voluntary
donations do not. A legal person that sustainably supports FOSS intended for
commercial use is an **open-source software steward** 🟢 (Art 3(14)): a documented
cybersecurity policy (Art 24(1)-(2)), limited Article 14 duties (Art 24(3)), no
fines (Art 64(10)(b)).

## 2. Who is the manufacturer?

| Role | Duties | Source |
|---|---|---|
| Manufacturer (own name or trademark, paid, monetised or free) | Arts 13, 14, conformity, CE | 🟢 Art 3(13), 13 |
| Importer or distributor placing it under **its own name or trademark**, or substantially modifying it | becomes the manufacturer | 🟢 Art 21 |
| Anyone else who substantially modifies and makes available | manufacturer for the affected part (or whole, if overall security is affected) | 🟢 Art 22 |
| Importer | verify CE, DoC, documentation, contact details before placing | 🟢 Art 19 |
| Distributor | verify CE and upstream compliance before making available | 🟢 Art 20 |

**Substantial modification**: a post-market change that affects compliance with
Annex I Part I or changes the assessed intended purpose 🟢 (Art 3(30)). 🟡 The
guidance asks whether the change adds threat vectors or attack scenarios or
alters their likelihood or impact; security updates that only reduce risk are
generally not substantial, but one that adds a new dependency (e.g. moves local
crypto to a manufacturer cloud) can be.

## 3. Which class?

Classification follows the product's **core functionality** 🟢 (Art 7(1)).
Integrating an important product (say, a VPN client) does not by itself make the
host product important 🟢 (Art 7(1), last sentence). Technical descriptions of
every category are in Commission Implementing Regulation (EU) 2025/2392
(adopted 28 Nov 2025) 🟡.

- **Important class I** (Annex III, 19 categories): identity and privileged access management incl. readers; browsers; password managers; anti-malware; VPN; network management; SIEM; boot managers; PKI; network interfaces; operating systems; internet routers, modems, switches; microprocessors, microcontrollers, ASICs and FPGAs with security functions; smart-home assistants; smart-home security products (locks, cameras, baby monitors, alarms); connected toys with social or location features; health-monitoring or children's wearables outside MDR/IVDR 🟢
- **Important class II** (Annex III, 4): hypervisors and container runtimes; firewalls and IDS/IPS; tamper-resistant microprocessors and microcontrollers 🟢
- **Critical** (Annex IV, 3): hardware devices with security boxes; smart meter gateways and other advanced-security devices incl. secure cryptoprocessing; smartcards and secure elements 🟢
- **Default**: everything else in scope

The Commission can amend Annex III by delegated act, with at least 12 months'
transition for new or upgraded categories 🟢 (Art 7(3)).

## 4. Which conformity route? (Art 32)

| Class | Open routes | Note |
|---|---|---|
| Default | A (internal control), B+C, H, EUCC | 🟢 Art 32(1) |
| Important I | B+C, H, EUCC; **A only if** harmonised standards, common specifications or an EUCC scheme at 'substantial' are applied **in full** | 🟢 Art 32(2) |
| Important II | B+C, H, or EUCC at 'substantial' — never A | 🟢 Art 32(3) |
| Critical | EUCC where a delegated act under Art 8(1) requires it; otherwise as class II | 🟢 Art 32(4) |
| FOSS in Annex III | any Art 32(1) route if the technical documentation is public | 🟢 Art 32(5) |

🔴 **The trap for class I:** as of 26 November 2026 no CRA harmonised standard had
been cited in the Official Journal 🟡 (standardisation request M/606, C(2025) 618,
amended 10 Nov 2026; EN 40000-1-1 and -1-2 ratified by CEN-CENELEC in November
2026 but not cited; most vertical standards still in public enquiry). A
notified body may accept a ratified EN as evidence under module B+C, but only a
cited one opens module A. Until one is cited, module A
is closed for class I and the plan needs a notified body. Check the OJ list
before you commit to A. Notified-body capacity is the schedule risk: the
notification regime only started on 11 June 2026.

## 5. Support period (Art 13(8))

At least **five years**, unless the product is expected to be in use for less, in
which case the support period equals the expected use time 🟢. Five years is a
floor, not a default 🟡: it must reflect how long users actually keep the product.
State the end date (at least month and year) at purchase 🟢 (Art 13(19)); keep each
security update available for 10 years or the rest of the support period,
whichever is longer 🟢 (Art 13(9)); record the basis in Annex VII point 4 🟢.

## Sources

1. Regulation (EU) 2024/2847, Arts 2, 3, 7, 8, 13, 19-22, 24, 32, 64, 69; Annexes III, IV, VIII — https://eur-lex.europa.eu/eli/reg/2024/2847/oj/eng
2. Commission Implementing Regulation (EU) 2025/2392 on the technical description of important and critical product categories (28 Nov 2025)
3. European Commission, guidance on the application of the CRA, Annex to C(2026) 5252, 27 July 2026
4. Commission standardisation request C(2025) 618 (M/606), 3 Feb 2025, amended 10 Nov 2026; status per cyberresilienceact.eu state of play and Cenitia OJEU tracker, Nov 2026
5. Regulation (EU) 2017/745 (MDR), Annex I §17.2 and §17.4; MDCG 2019-16 rev.1, Guidance on cybersecurity for medical devices
6. Commission Notice, *The 'Blue Guide' on the implementation of EU product rules 2022* (2022/C 247/01) — placing on the market applies per individual unit

## assets/article14_runbook.md (inlined)

# Article 14 reporting runbook

Fill this in once per organisation, then keep one copy of section 3 per event.
Field names follow Article 14 of Regulation (EU) 2024/2847; check the live
Single Reporting Platform (SRP) form before your first report.

## 1. Standing set-up (do before anything happens)

| Item | Value | Owner |
|---|---|---|
| CSIRT designated as coordinator (Art 14(7)) and the basis (main establishment / authorised rep / importer / distributor / most users) | | |
| SRP accounts: who can submit, who is the backup, 24/7 coverage | | |
| Who decides "aware" (initial assessment owner) and how it is logged | | |
| Product list with the Member States each is made available in | from `cra_scope_classifier.py` | |
| User-notification channel per product (advisory page, CSAF feed, email) (Art 14(8)) | | |
| Micro or small enterprise? (Art 64(10)(a) affects fines, not the duty) | | |

## 2. Triage: is it reportable?

1. Actively exploited vulnerability? Reliable evidence that a malicious actor exploited it in a system without permission (Art 3(42)). Good-faith research and a component flaw not exploited in your product do not count.
2. Severe incident? Affects or could affect protection of sensitive or important data or functions, or led or could lead to malicious code in the product or user networks (Art 14(5)). Example: compromise of your update signing or release pipeline.
3. Record **detected at** and **aware at** (initial assessment reached reasonable certainty, Commission guidance C(2026) 5252). The SRP does not record awareness; this log is your evidence.

## 3. Per-event record

| Field | Value |
|---|---|
| Event id / kind (vulnerability or incident) | |
| Product(s), versions | |
| Detected at (with UTC offset) | |
| Aware at (with UTC offset), decided by | |
| **Early warning due** (aware + 24 h) / sent at | |
| Member States where made available | |
| Incidents: unlawful or malicious act suspected? | |
| **Notification due** (aware + 72 h) / sent at | |
| Nature of exploit or incident, initial assessment | |
| Corrective and mitigating measures taken; measures users can take | |
| Sensitivity of the information | |
| Corrective measure available at | |
| **Final report due** (vuln: fix + 14 days; incident: notification + 1 month) / sent at | |
| Severity and impact; malicious actor (vuln) or root cause (incident) | |
| Security update details | |
| Users informed at, channel, machine-readable? | |

Run `python scripts/art14_report_clock.py --events <log.csv>` after every update to the log.

## 4. After closure

- Publish the fixed-vulnerability advisory (Annex I Part II(4)).
- Feed root cause into the risk assessment (Art 13(3), (7)).
- If the component is third-party, report the flaw and share the fix with its maintainer (Art 13(6)).

## assets/assessment.example.csv (inlined)

```csv
id,status,evidence,justification,owner
P1-1,MET,evidence/P1-1.md,"",Security
P1-2a,MET,evidence/P1-2a.md,"",Security
P1-2b,PARTIAL,default admin password rotated at first boot; reset tested on v4 only,"",Firmware
P1-2c,MET,evidence/P1-2c.md,"",Security
P1-2d,MET,evidence/P1-2d.md,"",Security
P1-2e,MET,evidence/P1-2e.md,"",Security
P1-2f,MET,evidence/P1-2f.md,"",Security
P1-2g,NA,,"",Privacy
P1-2h,MET,evidence/P1-2h.md,"",Security
P1-2i,MET,evidence/P1-2i.md,"",Security
P1-2j,MET,evidence/P1-2j.md,"",Security
P1-2k,MET,evidence/P1-2k.md,"",Security
P1-2l,NOT_MET,,"",Platform
P1-2m,NA,,"Device stores no user data; all telemetry is forwarded and not retained (risk assessment RA-7 s.4)",Platform
P2-1,MET,sbom/cyclonedx-1.6.json,"",Release eng
P2-2,MET,evidence/P2-2.md,"",Security
P2-3,MET,evidence/P2-3.md,"",Security
P2-4,MET,evidence/P2-4.md,"",Security
P2-5,MET,,"",PSIRT
P2-6,MET,evidence/P2-6.md,"",Security
P2-7,MET,evidence/P2-7.md,"",Security
P2-8,MET,evidence/P2-8.md,"",Security
TD-1,MET,evidence/TD-1.md,"",Security
TD-2,MET,evidence/TD-2.md,"",Security
TD-3,MET,evidence/TD-3.md,"",Security
TD-4,NOT_MET,,"",Product
TD-5,MET,evidence/TD-5.md,"",Security
TD-6,MET,evidence/TD-6.md,"",Security
TD-7,MET,evidence/TD-7.md,"",Security
TD-8,NA,,"",Release eng
UI-1,MET,evidence/UI-1.md,"",Security
UI-2,MET,evidence/UI-2.md,"",Security
UI-3,MET,evidence/UI-3.md,"",Security
UI-4,MET,evidence/UI-4.md,"",Security
UI-5,MET,evidence/UI-5.md,"",Security
UI-6,MET,evidence/UI-6.md,"",Security
UI-7,MET,evidence/UI-7.md,"",Security
UI-8,MET,evidence/UI-8.md,"",Security
UI-9,NA,,"SBOM is not shared with users",Product
```

## assets/events.example.csv (inlined)

```csv
id,kind,product,detected_at,aware_at,early_warning_at,notification_at,corrective_available_at,final_report_at,users_informed_at,exploited_in_product,malicious_suspected,member_states,corrective_measures,severity_impact,root_cause
VULN-2026-014,vulnerability,Clinic Gateway Router,2026-10-02T08:10:00+02:00,2026-10-02T15:40:00+02:00,2026-10-03T09:00:00+02:00,2026-10-04T17:30:00+02:00,2026-10-09T12:00:00+02:00,2026-10-20T10:00:00+02:00,2026-10-09T16:00:00+02:00,yes,,DE AT NL,firmware 4.2.1; disable remote admin,CVSS 9.8 RCE on WAN admin,
VULN-2026-019,vulnerability,GaitCam Home,2026-11-07T22:05:00+01:00,2026-11-09T11:00:00+01:00,2026-11-09T19:00:00+01:00,,,,,yes,,DE,,,
INC-2026-003,incident,GaitCam Home,2026-11-08T06:00:00+01:00,,,,,,,,unknown,DE,,,
VULN-2026-020,vulnerability,Sensor SDK v3,2026-11-05T10:00:00+01:00,2026-11-05T12:00:00+01:00,,,,,,no,,,,,
VULN-2026-007,vulnerability,Clinic Gateway Router,2026-08-20T09:00:00+02:00,2026-08-21T09:00:00+02:00,,,,,,yes,,DE,,,
```

## assets/inventory.example.csv (inlined)

```csv
product,role,sector_regulation,data_connection,commercial,annex_category,core_function,harmonised_standards_full,eucc_substantial,foss_docs_public,planned_route,placed_on_market,substantially_modified,support_years,expected_use_years,support_basis,main_establishment,authorised_rep_ms,importer_ms,distributor_ms,most_users_ms
GaitCam Home (consumer fall-alert camera),manufacturer,none,yes,yes,III-I-17,yes,no,no,,A,2028-03-01,,5,8,,DE,,,,
GaitCam Pro (MDR class IIa software),manufacturer,mdr,yes,yes,,,,,,,2024-05-01,,,,,DE,,,,
Clinic Gateway Router,manufacturer,none,yes,yes,III-I-12,yes,no,no,,B+C,2028-06-01,,7,7,Router fleet data: median 7.2 years in field,DE,,,,
EdgeGuard Firewall (rebranded OEM),own_brand,none,yes,yes,III-II-2,yes,no,no,,A,2028-01-15,,5,5,,,,AT,,
Sensor SDK v3 (legacy),manufacturer,none,yes,yes,,,,,,,2025-02-01,no,3,6,,,,,,
Community parser library,steward,none,yes,no,,,,,,,,,,,,NL,,,,
```

## assets/sbom.example.cdx.json (inlined)

```json
{
  "bomFormat": "CycloneDX",
  "specVersion": "1.6",
  "metadata": {
    "timestamp": "2026-11-02T10:00:00Z",
    "component": {
      "type": "firmware",
      "bom-ref": "pkg:generic/clinic-gateway@4.2.1",
      "name": "clinic-gateway",
      "version": "4.2.1",
      "supplier": {
        "name": "Example GmbH"
      }
    }
  },
  "components": [
    {
      "bom-ref": "pkg:generic/openssl@3.0.15",
      "name": "openssl",
      "version": "3.0.15",
      "purl": "pkg:generic/openssl@3.0.15",
      "supplier": {
        "name": "OpenSSL Foundation"
      },
      "hashes": [
        {
          "alg": "SHA-256",
          "content": "23c666d0edf20f14249b3d8f0368acaee9ab585b09e1de82107c66e1f3ec9533"
        }
      ]
    },
    {
      "bom-ref": "pkg:generic/busybox@1.36.1",
      "name": "busybox",
      "version": "1.36.1",
      "purl": "pkg:generic/busybox@1.36.1"
    },
    {
      "bom-ref": "pkg:generic/vendor-blob",
      "name": "wifi-firmware-blob"
    }
  ],
  "dependencies": [
    {
      "ref": "pkg:generic/clinic-gateway@4.2.1",
      "dependsOn": [
        "pkg:generic/openssl@3.0.15",
        "pkg:generic/busybox@1.36.1",
        "pkg:generic/vendor-blob"
      ]
    },
    {
      "ref": "pkg:generic/busybox@1.36.1",
      "dependsOn": [
        "pkg:generic/musl@1.2.4"
      ]
    }
  ]
}
```

## scripts/annex_i_gap_check.py (inlined — save as annex_i_gap_check.py to run)

```python
#!/usr/bin/env python3
"""Check a CRA readiness assessment against Annex I, Annex II and Annex VII before the EU declaration of conformity.

A manufacturer may sign the EU declaration of conformity and affix the CE
marking only once conformity with the essential cybersecurity requirements is
demonstrated (Art 13(12), Art 28). This script reads one row per requirement,
refuses an assessment that skips any, and says what stands between the product
and a signable declaration.

Requirement ids (all 39 must be present)
  P1-1, P1-2a .. P1-2m   Annex I Part I: cybersecurity properties of the product
  P2-1 .. P2-8           Annex I Part II: vulnerability handling (applies to every product)
  TD-1 .. TD-8           Annex VII: technical documentation
  UI-1 .. UI-9           Annex II: information and instructions to the user
  Run --list to print them with titles.

Findings
  NOT_MET_ESSENTIAL   an Annex I requirement NOT_MET: no declaration can be signed           BLOCKER
  NA_NOT_ALLOWED      NA on a requirement that applies to every product                       BLOCKER
  NOT_MET_DOC         Annex VII or Annex II item NOT_MET                                      HIGH
  PARTIAL             a requirement only partly met                                           HIGH
  MET_NO_EVIDENCE     MET with no evidence reference                                          HIGH
  NA_NO_REASON        NA without the written justification Art 13(4) requires                 HIGH
  SBOM_NOT_CHECKED    P2-1 marked MET without a passing sbom_check.py run noted in evidence    MEDIUM

CSV columns: id, status (MET | PARTIAL | NOT_MET | NA), evidence, justification, owner

Deterministic, stdlib only, no network. It checks completeness and internal
consistency; whether evidence actually demonstrates conformity is for the
manufacturer and, on routes B+C or H, the notified body.

Exit codes:
    0  READY_FOR_DECLARATION
    2  GAPS (HIGH or MEDIUM findings)
    3  invalid input (unknown id, missing ids, bad status)
    4  BLOCKED
"""

import argparse
import csv
import io
import json
import sys

REQS = [
    ("P1-1", "Designed, developed and produced to ensure a cybersecurity level appropriate to the risks", "Annex I Part I(1)", False),
    ("P1-2a", "Made available without known exploitable vulnerabilities", "Annex I Part I(2)(a)", False),
    ("P1-2b", "Secure by default configuration, with reset to the original state", "Annex I Part I(2)(b)", True),
    ("P1-2c", "Vulnerabilities addressable by security updates; automatic updates on by default with opt-out, notification, postponement", "Annex I Part I(2)(c)", True),
    ("P1-2d", "Protection from unauthorised access (authentication, identity or access management) and reporting of possible unauthorised access", "Annex I Part I(2)(d)", True),
    ("P1-2e", "Confidentiality of stored, transmitted or processed data (e.g. state-of-the-art encryption at rest and in transit)", "Annex I Part I(2)(e)", True),
    ("P1-2f", "Integrity of data, commands, programs and configuration; report corruption", "Annex I Part I(2)(f)", True),
    ("P1-2g", "Data minimisation: process only data adequate, relevant and limited to the intended purpose", "Annex I Part I(2)(g)", True),
    ("P1-2h", "Availability of essential and basic functions, incl. after an incident; resilience against denial-of-service", "Annex I Part I(2)(h)", True),
    ("P1-2i", "Minimise negative impact on the availability of services provided by other devices or networks", "Annex I Part I(2)(i)", True),
    ("P1-2j", "Limit attack surfaces, including external interfaces", "Annex I Part I(2)(j)", True),
    ("P1-2k", "Reduce incident impact with exploitation mitigation mechanisms and techniques", "Annex I Part I(2)(k)", True),
    ("P1-2l", "Record and monitor relevant internal activity (access to or modification of data, services, functions), with user opt-out", "Annex I Part I(2)(l)", True),
    ("P1-2m", "Users can securely and easily remove all data and settings permanently; secure transfer where data moves to other systems", "Annex I Part I(2)(m)", True),
    ("P2-1", "Identify and document vulnerabilities and components, incl. a machine-readable SBOM covering at least top-level dependencies", "Annex I Part II(1)", False),
    ("P2-2", "Address and remediate vulnerabilities without delay, incl. security updates; separate from functionality updates where technically feasible", "Annex I Part II(2)", False),
    ("P2-3", "Effective and regular tests and reviews of the product's security", "Annex I Part II(3)", False),
    ("P2-4", "Once an update is available, share and publicly disclose fixed vulnerabilities (description, products, impact, severity, remediation)", "Annex I Part II(4)", False),
    ("P2-5", "Put in place and enforce a coordinated vulnerability disclosure policy", "Annex I Part II(5)", False),
    ("P2-6", "Facilitate sharing of information on potential vulnerabilities, incl. a contact address for reports", "Annex I Part II(6)", False),
    ("P2-7", "Mechanisms to securely distribute updates, automatically where applicable for security updates", "Annex I Part II(7)", False),
    ("P2-8", "Disseminate security updates without delay and free of charge, with advisory messages", "Annex I Part II(8)", False),
    ("TD-1", "General description: intended purpose, software versions, hardware photos/layout, user information", "Annex VII(1)", False),
    ("TD-2", "Design, development, production and vulnerability handling (SBOM, CVD policy, contact address, update distribution)", "Annex VII(2)", False),
    ("TD-3", "Cybersecurity risk assessment (Art 13) and how Annex I Part I applies", "Annex VII(3)", False),
    ("TD-4", "Information taken into account to determine the support period (Art 13(8))", "Annex VII(4)", False),
    ("TD-5", "Harmonised standards, common specifications or certification schemes applied, or the solutions adopted instead", "Annex VII(5)", False),
    ("TD-6", "Reports of tests verifying conformity with Annex I Parts I and II", "Annex VII(6)", False),
    ("TD-7", "Copy of the EU declaration of conformity", "Annex VII(7)", False),
    ("TD-8", "SBOM, available on reasoned request of a market surveillance authority", "Annex VII(8)", True),
    ("UI-1", "Manufacturer name, postal address, email or other digital contact, website", "Annex II(1)", False),
    ("UI-2", "Single point of contact for vulnerability reports and where the CVD policy is found", "Annex II(2)", False),
    ("UI-3", "Name, type and information to uniquely identify the product", "Annex II(3)", False),
    ("UI-4", "Intended purpose, security environment, essential functionalities and security properties", "Annex II(4)", False),
    ("UI-5", "Known or foreseeable circumstances leading to significant cybersecurity risks", "Annex II(5)", False),
    ("UI-6", "Internet address of the EU declaration of conformity, where applicable", "Annex II(6)", True),
    ("UI-7", "Type of technical security support and the end date of the support period", "Annex II(7)", False),
    ("UI-8", "Detailed instructions: secure commissioning and use, effect of changes, installing updates, secure decommissioning, turning off automatic updates, integrator information", "Annex II(8)", False),
    ("UI-9", "Where the SBOM can be accessed, if the manufacturer makes it available to users", "Annex II(9)", True),
]
IDS = [r[0] for r in REQS]
INFO = {r[0]: {"title": r[1], "ref": r[2], "na_allowed": r[3]} for r in REQS}
CANON = {x.upper(): x for x in IDS}
STATUSES = {"MET", "PARTIAL", "NOT_MET", "NA"}
SEVERITY_ORDER = ["BLOCKER", "HIGH", "MEDIUM"]


def _sample():
    rows = ["id,status,evidence,justification,owner"]
    special = {
        "P1-2b": ("PARTIAL", "default admin password rotated at first boot; reset tested on v4 only", "", "Firmware"),
        "P1-2g": ("NA", "", "", "Privacy"),
        "P1-2l": ("NOT_MET", "", "", "Platform"),
        "P1-2m": ("NA", "", "Device stores no user data; all telemetry is forwarded and not retained (risk assessment RA-7 s.4)", "Platform"),
        "P2-1": ("MET", "sbom/cyclonedx-1.6.json", "", "Release eng"),
        "P2-5": ("MET", "", "", "PSIRT"),
        "TD-4": ("NOT_MET", "", "", "Product"),
        "TD-8": ("NA", "", "", "Release eng"),
        "UI-9": ("NA", "", "SBOM is not shared with users", "Product"),
    }
    for rid in IDS:
        st, ev, ju, ow = special.get(rid, ("MET", f"evidence/{rid}.md", "", "Security"))
        rows.append(f"{rid},{st},{ev},\"{ju}\",{ow}")
    return "\n".join(rows) + "\n"


SAMPLE = _sample()


def run(text):
    rows = list(csv.DictReader(io.StringIO(text)))
    if not rows or "id" not in rows[0] or "status" not in rows[0]:
        raise ValueError("assessment CSV needs at least id and status columns")
    seen = {}
    for i, r in enumerate(rows, start=2):
        rid = CANON.get((r.get("id") or "").strip().upper(), (r.get("id") or "").strip())
        st = (r.get("status") or "").strip().upper().replace(" ", "_")
        if rid not in INFO:
            raise ValueError(f"row {i}: unknown id '{rid}' (run --list)")
        if rid in seen:
            raise ValueError(f"row {i}: duplicate id {rid}")
        if st not in STATUSES:
            raise ValueError(f"row {i} ({rid}): status '{st}' is not MET, PARTIAL, NOT_MET or NA")
        seen[rid] = {"status": st, "evidence": (r.get("evidence") or "").strip(),
                     "justification": (r.get("justification") or "").strip(), "owner": (r.get("owner") or "").strip()}
    missing = [x for x in IDS if x not in seen]
    if missing:
        raise ValueError(f"{len(missing)} requirements not assessed (unassessed is not MET): {', '.join(missing)}")

    findings = []

    def add(sev, code, rid, msg):
        findings.append({"severity": sev, "code": code, "id": rid, "ref": INFO[rid]["ref"],
                         "owner": seen[rid]["owner"], "message": msg})

    for rid in IDS:
        row, meta = seen[rid], INFO[rid]
        essential = rid.startswith("P")
        st = row["status"]
        if st == "NOT_MET":
            if essential:
                add("BLOCKER", "NOT_MET_ESSENTIAL", rid, f"{meta['title']}")
            else:
                add("HIGH", "NOT_MET_DOC", rid, f"{meta['title']}")
        elif st == "PARTIAL":
            add("HIGH", "PARTIAL", rid, f"{meta['title']}" + (f" ({row['evidence']})" if row["evidence"] else ""))
        elif st == "NA":
            if not meta["na_allowed"]:
                why = {"P2": "Annex I Part II has no 'where applicable': vulnerability handling applies to every product",
                       "P1-2a": "no product may be made available with known exploitable vulnerabilities, so this cannot be NA"}.get(
                          rid if rid == "P1-2a" else rid[:2], "this applies to every product")
                add("BLOCKER", "NA_NOT_ALLOWED", rid, f"{meta['title']}: {why}")
            elif not row["justification"]:
                why = ("an Annex I requirement marked not applicable needs a justification in the technical documentation (Art 13(4))"
                       if essential else "record why this item does not apply to the product")
                add("HIGH", "NA_NO_REASON", rid, why)
        elif st == "MET":
            if not row["evidence"]:
                add("HIGH", "MET_NO_EVIDENCE", rid, f"{meta['title']}: name the test report, document or artefact")
            elif rid == "P2-1" and "sbom_check" not in row["evidence"].lower():
                add("MEDIUM", "SBOM_NOT_CHECKED", rid, "run sbom_check.py on the SBOM and cite its PASS in the evidence column")

    counts = {s: sum(1 for f in findings if f["severity"] == s) for s in SEVERITY_ORDER}
    status_counts = {s: sum(1 for r in seen.values() if r["status"] == s) for s in sorted(STATUSES)}
    verdict = "BLOCKED" if counts["BLOCKER"] else "GAPS" if findings else "READY_FOR_DECLARATION"
    findings.sort(key=lambda f: (SEVERITY_ORDER.index(f["severity"]), IDS.index(f["id"])))
    return {"verdict": verdict, "summary": {"requirements": len(IDS), "status": status_counts, "findings": counts},
            "findings": findings}


def render(out):
    s = out["summary"]
    lines = [f"Annex I / II / VII readiness: {out['verdict']}",
             f"{s['requirements']} requirements: " + ", ".join(f"{k} {v}" for k, v in s["status"].items()), ""]
    for f in out["findings"]:
        owner = f" (owner: {f['owner']})" if f["owner"] else ""
        lines.append(f"{f['severity']:<7} {f['code']:<18} {f['id']:<6} {f['message']} [{f['ref']}]{owner}")
    if not out["findings"]:
        lines.append("No gaps recorded. The declaration is the manufacturer's: name who signs it (Art 28).")
    lines += ["", "Completeness check only: it does not judge whether the evidence demonstrates conformity."]
    return "\n".join(lines)


EXIT = {"READY_FOR_DECLARATION": 0, "GAPS": 2, "BLOCKED": 4}


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__.split("\n\n")[0],
                                epilog="Exit codes: 0 ready, 2 gaps, 3 invalid input, 4 blocked.")
    p.add_argument("--assessment", help="assessment CSV: id,status,evidence,justification,owner")
    p.add_argument("--list", action="store_true", help="print all requirement ids with titles and exit")
    p.add_argument("--template", action="store_true", help="print a blank assessment CSV with every id and exit")
    p.add_argument("--sample", action="store_true", help="run on a built-in example assessment")
    p.add_argument("--output", choices=["text", "json"], default="text")
    p.add_argument("--json", action="store_true", help="shorthand for --output json")
    a = p.parse_args(argv)
    if a.json:
        a.output = "json"
    if a.list:
        if a.output == "json":
            print(json.dumps(INFO, indent=2))
        else:
            for rid, title, ref, na in REQS:
                print(f"{rid:<6} {ref:<22} {'NA ok ' if na else 'always'}  {title}")
        return 0
    if a.template:
        print("id,status,evidence,justification,owner")
        for rid in IDS:
            print(f"{rid},NOT_MET,,,")
        return 0
    try:
        if a.sample:
            text = SAMPLE
        else:
            if not a.assessment:
                p.print_usage(sys.stderr)
                print("error: give --assessment, --list, --template or --sample", file=sys.stderr)
                return 3
            with open(a.assessment, newline="", encoding="utf-8-sig") as fh:
                text = fh.read()
        out = run(text)
    except (OSError, ValueError, csv.Error) as e:
        if a.output == "json":
            print(json.dumps({"verdict": "INVALID_INPUT", "errors": [str(e)]}, indent=2))
        else:
            print(f"error: {e}", file=sys.stderr)
        return 3
    print(json.dumps(out, indent=2) if a.output == "json" else render(out))
    return EXIT[out["verdict"]]


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/art14_report_clock.py (inlined — save as art14_report_clock.py to run)

```python
#!/usr/bin/env python3
"""Run the Article 14 reporting clock for CRA vulnerabilities and severe incidents.

Since 11 September 2026 (Art 71(2)) a manufacturer must report every actively
exploited vulnerability and every severe incident affecting the security of a
product with digital elements to the CSIRT designated as coordinator and ENISA,
through the Single Reporting Platform. The clock starts when the manufacturer
becomes aware. This script reads an event log and says, per event, which
report is due when, which is late, and what the report must contain.

Deadlines (Regulation (EU) 2024/2847)
  actively exploited vulnerability (Art 14(2))
    early warning   24 hours after awareness            (a)
    notification    72 hours after awareness            (b)
    final report    14 days after a corrective or mitigating measure is available   (c)
  severe incident (Art 14(4))
    early warning   24 hours after awareness            (a)  must say if unlawful/malicious acts are suspected
    notification    72 hours after awareness            (b)
    final report    one month after the incident notification was submitted        (c)
  users (Art 14(8))  inform impacted users, and where appropriate all users, after awareness

Findings
  OVERDUE               a report whose deadline has passed and that was not sent              BLOCKER
  AWARENESS_NOT_RECORDED  no awareness timestamp: the clock runs from detection instead       BLOCKER
  LATE                  a report sent after its deadline: record why                          HIGH
  USERS_NOT_INFORMED    corrective measure available but users not informed (Art 14(8))       HIGH
  MISSING_CONTENT       a required field for a sent report is blank                           HIGH
  DUE_SOON              a report due inside --warn-hours                                       MEDIUM
  SLOW_ASSESSMENT       more than 24 hours from detection to awareness: document the triage    MEDIUM
  NOT_REPORTABLE        aware before 11 Sep 2026, or a component flaw not exploited in your product  INFO

Event CSV columns (timestamps ISO 8601 with offset, e.g. 2026-11-03T09:15:00+01:00):
  id, kind (vulnerability|incident), product, detected_at, aware_at, early_warning_at,
  notification_at, corrective_available_at, final_report_at, users_informed_at,
  exploited_in_product (yes|no), malicious_suspected (yes|no|unknown), member_states,
  corrective_measures, severity_impact, root_cause

"Aware" follows the Commission guidance C(2026) 5252: an initial assessment
has reached a reasonable degree of certainty. The Single Reporting Platform does
not record that moment, so your own log is the evidence.

Deterministic, stdlib only, no network; it does not submit anything.

Exit codes:
    0  every due report sent on time, nothing open
    2  reports pending or findings below BLOCKER
    3  invalid input
    4  OVERDUE or awareness not recorded
"""

import argparse
import calendar
import csv
import datetime as dt
import io
import json
import sys

UTC = dt.timezone.utc
IN_FORCE_DATE = dt.date(2026, 9, 11)  # Art 71(2), compared on the local date of awareness
H24, H72 = dt.timedelta(hours=24), dt.timedelta(hours=72)
D14 = dt.timedelta(days=14)
YES = {"yes", "y", "true", "1"}
NO = {"no", "n", "false", "0"}
SEVERITY_ORDER = ["BLOCKER", "HIGH", "MEDIUM", "INFO"]

REQUIRED_CONTENT = {
    ("vulnerability", "early_warning"): ["member_states"],
    ("vulnerability", "notification"): ["corrective_measures"],
    ("vulnerability", "final_report"): ["severity_impact", "corrective_measures"],
    ("incident", "early_warning"): ["malicious_suspected", "member_states"],
    ("incident", "notification"): ["corrective_measures"],
    ("incident", "final_report"): ["severity_impact", "root_cause", "corrective_measures"],
}
CONTENT_REF = {
    "member_states": "Member States where the product is made available (Art 14(2)(a), 14(4)(a))",
    "malicious_suspected": "whether unlawful or malicious acts are suspected (Art 14(4)(a))",
    "corrective_measures": "corrective or mitigating measures taken and those users can take (Art 14(2)(b), 14(4)(b))",
    "severity_impact": "severity and impact (Art 14(2)(c), 14(4)(c))",
    "root_cause": "type of threat or root cause (Art 14(4)(c)(ii))",
}

SAMPLE = """id,kind,product,detected_at,aware_at,early_warning_at,notification_at,corrective_available_at,final_report_at,users_informed_at,exploited_in_product,malicious_suspected,member_states,corrective_measures,severity_impact,root_cause
VULN-2026-014,vulnerability,Clinic Gateway Router,2026-10-02T08:10:00+02:00,2026-10-02T15:40:00+02:00,2026-10-03T09:00:00+02:00,2026-10-04T17:30:00+02:00,2026-10-09T12:00:00+02:00,2026-10-20T10:00:00+02:00,2026-10-09T16:00:00+02:00,yes,,DE AT NL,firmware 4.2.1; disable remote admin,CVSS 9.8 RCE on WAN admin,
VULN-2026-019,vulnerability,GaitCam Home,2026-11-07T22:05:00+01:00,2026-11-09T11:00:00+01:00,2026-11-09T19:00:00+01:00,,,,,yes,,DE,,,
INC-2026-003,incident,GaitCam Home,2026-11-08T06:00:00+01:00,,,,,,,,unknown,DE,,,
VULN-2026-020,vulnerability,Sensor SDK v3,2026-11-05T10:00:00+01:00,2026-11-05T12:00:00+01:00,,,,,,no,,,,,
VULN-2026-007,vulnerability,Clinic Gateway Router,2026-08-20T09:00:00+02:00,2026-08-21T09:00:00+02:00,,,,,,yes,,DE,,,
"""


def norm(v):
    return (v or "").strip()


def parse_ts(v, field):
    v = norm(v)
    if not v:
        return None
    try:
        t = dt.datetime.fromisoformat(v.replace("Z", "+00:00"))
    except ValueError:
        raise ValueError(f"{field}: '{v}' is not an ISO 8601 timestamp")
    if t.tzinfo is None:
        raise ValueError(f"{field}: '{v}' has no UTC offset; a 24-hour clock needs one (e.g. +01:00 or Z)")
    return t


def add_month(t):
    """Same day next month, clamped to the month's last day (Art 14(4)(c): 'within one month')."""
    y, m = (t.year + 1, 1) if t.month == 12 else (t.year, t.month + 1)
    return t.replace(year=y, month=m, day=min(t.day, calendar.monthrange(y, m)[1]))


def fmt(t):
    return t.astimezone(UTC).strftime("%Y-%m-%d %H:%M UTC") if t else "-"


def hours(delta):
    return round(delta.total_seconds() / 3600, 1)


def evaluate(row, line, now, warn, small):
    eid = norm(row.get("id")) or f"row {line}"
    kind = norm(row.get("kind")).lower()
    if kind not in {"vulnerability", "incident"}:
        raise ValueError(f"row {line} ({eid}): kind must be vulnerability or incident")
    ts = {c: parse_ts(row.get(c), f"row {line} {c}") for c in
          ("detected_at", "aware_at", "early_warning_at", "notification_at",
           "corrective_available_at", "final_report_at", "users_informed_at")}
    findings, reports = [], []

    def add(sev, code, msg, ref):
        findings.append({"severity": sev, "code": code, "message": msg, "ref": ref})

    ev = {"id": eid, "kind": kind, "product": norm(row.get("product")), "reportable": True,
          "clock_start": None, "clock_basis": None, "reports": reports, "findings": findings}

    if kind == "vulnerability" and norm(row.get("exploited_in_product")).lower() in NO:
        ev["reportable"] = False
        add("INFO", "NOT_REPORTABLE", "no reliable evidence that a malicious actor exploited it in your product, so it is not an actively exploited vulnerability: fix it under Annex I Part II, tell the component maintainer if it sits in a third-party component (Art 13(6)); a voluntary report is possible (Art 15)", "Art 3(42), Art 13(6), Art 15")
        return ev

    start, basis = ts["aware_at"], "awareness"
    if start is None:
        if ts["detected_at"] is None:
            raise ValueError(f"row {line} ({eid}): needs aware_at or at least detected_at")
        start, basis = ts["detected_at"], "detection (awareness not recorded)"
        add("BLOCKER", "AWARENESS_NOT_RECORDED", "no awareness timestamp; the clock is run from detection, the earliest moment an authority could argue. Record when the initial assessment reached reasonable certainty", "Art 14(2), 14(4); Commission guidance C(2026) 5252")
    elif ts["detected_at"] and start - ts["detected_at"] > H24:
        add("MEDIUM", "SLOW_ASSESSMENT", f"{hours(start - ts['detected_at'])} h from detection to awareness; keep the triage record that shows why", "Commission guidance C(2026) 5252")
    if ts["detected_at"] and start < ts["detected_at"]:
        raise ValueError(f"row {line} ({eid}): aware_at is before detected_at")
    ev["clock_start"], ev["clock_basis"] = start.isoformat(), basis

    if start.date() < IN_FORCE_DATE:
        ev["reportable"] = False
        add("INFO", "NOT_REPORTABLE", "awareness before 11 Sep 2026, when Article 14 did not yet apply. Exploitation that first becomes known on or after that date is reportable", "Art 71(2)")
        return ev

    para = "14(2)" if kind == "vulnerability" else "14(4)"
    plan = [("early_warning", start + H24, f"Art {para}(a)"), ("notification", start + H72, f"Art {para}(b)")]
    if kind == "vulnerability":
        fix = ts["corrective_available_at"]
        plan.append(("final_report", fix + D14 if fix else None, f"Art {para}(c)"))
    else:
        sent = ts["notification_at"]
        plan.append(("final_report", add_month(sent) if sent else None, f"Art {para}(c)"))

    for name, due, ref in plan:
        sent = ts[f"{name}_at"]
        r = {"report": name, "due": due.isoformat() if due else None, "sent": sent.isoformat() if sent else None, "ref": ref}
        if sent and due and sent > due:
            r["status"] = "LATE"
            note = " (micro or small enterprise: Art 64(10)(a) excludes fines for this 24-hour deadline, the duty itself stands)" if name == "early_warning" and small else ""
            add("HIGH", "LATE", f"{name} sent {hours(sent - due)} h after the deadline{note}", ref)
        elif sent:
            r["status"] = "ON_TIME"
        elif due is None:
            r["status"] = "WAITING"
            r["waiting_for"] = "corrective or mitigating measure" if kind == "vulnerability" else "incident notification"
        elif now > due:
            r["status"] = "OVERDUE"
            note = " Art 64(10)(a) excludes fines for micro and small enterprises on this 24-hour deadline; send it now anyway." if name == "early_warning" and small else ""
            add("BLOCKER", "OVERDUE", f"{name} was due {fmt(due)}, {hours(now - due)} h ago.{note}", ref)
        else:
            r["status"] = "DUE"
            r["hours_left"] = hours(due - now)
            if due - now <= warn:
                add("MEDIUM", "DUE_SOON", f"{name} due {fmt(due)} ({hours(due - now)} h left)", ref)
        if sent:
            for col in REQUIRED_CONTENT[(kind, name)]:
                val = norm(row.get(col)).lower()
                if not val or (col == "malicious_suspected" and val not in YES | NO | {"unknown"}):
                    add("HIGH", "MISSING_CONTENT", f"{name}: no record of {CONTENT_REF[col]}", ref)
        reports.append(r)

    if ts["users_informed_at"] is None and ts["corrective_available_at"] is not None:
        add("HIGH", "USERS_NOT_INFORMED", "a corrective or mitigating measure exists but impacted users have not been informed; use a structured, machine-readable advisory where appropriate", "Art 14(8)")
    return ev


def run(text, now, warn, small):
    rows = list(csv.DictReader(io.StringIO(text)))
    if not rows:
        raise ValueError("event log has no rows")
    events = [evaluate(r, i + 2, now, warn, small) for i, r in enumerate(rows)]
    counts = {s: 0 for s in SEVERITY_ORDER}
    pending = 0
    for e in events:
        for f in e["findings"]:
            counts[f["severity"]] += 1
        pending += sum(1 for r in e["reports"] if r["status"] in {"DUE", "WAITING"})
    verdict = "OVERDUE" if counts["BLOCKER"] else "OPEN" if pending or counts["HIGH"] or counts["MEDIUM"] else "ON_TIME"
    return {"verdict": verdict, "as_of": now.isoformat(), "small_enterprise": small,
            "summary": {"events": len(events), "reportable": sum(e["reportable"] for e in events),
                        "pending_reports": pending, "findings": counts},
            "events": events}


def render(out):
    lines = [f"Article 14 clock: {out['verdict']}  (as of {fmt(dt.datetime.fromisoformat(out['as_of']))})", ""]
    for e in out["events"]:
        lines.append(f"- {e['id']} [{e['kind']}] {e['product']}" + ("" if e["reportable"] else "  (not reportable)"))
        if e["clock_start"]:
            lines.append(f"    clock from {e['clock_basis']}: {fmt(dt.datetime.fromisoformat(e['clock_start']))}")
        for r in e["reports"]:
            due = fmt(dt.datetime.fromisoformat(r["due"])) if r["due"] else f"after {r.get('waiting_for', '?')}"
            extra = f", {r['hours_left']} h left" if "hours_left" in r else ""
            lines.append(f"    {r['report']:<13} {r['status']:<8} due {due}{extra}  [{r['ref']}]")
        for f in sorted(e["findings"], key=lambda f: SEVERITY_ORDER.index(f["severity"])):
            lines.append(f"    {f['severity']:<7} {f['code']}: {f['message']} [{f['ref']}]")
    s = out["summary"]
    lines += ["", f"{s['events']} events, {s['reportable']} reportable, {s['pending_reports']} reports pending. "
              "Findings: " + ", ".join(f"{k} {v}" for k, v in s["findings"].items()),
              "Submit through the ENISA Single Reporting Platform to the CSIRT designated as coordinator (Art 14(7), Art 16)."]
    return "\n".join(lines)


EXIT = {"ON_TIME": 0, "OPEN": 2, "OVERDUE": 4}


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__.split("\n\n")[0],
                                epilog="Exit codes: 0 on time, 2 open, 3 invalid input, 4 overdue.")
    p.add_argument("--events", help="event log CSV (columns in the module docstring)")
    p.add_argument("--as-of", help="evaluation time, ISO 8601 with offset (default: now)")
    p.add_argument("--warn-hours", type=float, default=12, help="flag reports due within this many hours (default 12)")
    p.add_argument("--small-enterprise", action="store_true",
                   help="manufacturer is a micro or small enterprise (notes Art 64(10)(a) on the 24-hour deadline)")
    p.add_argument("--sample", action="store_true", help="run on a built-in example log")
    p.add_argument("--output", choices=["text", "json"], default="text")
    p.add_argument("--json", action="store_true", help="shorthand for --output json")
    a = p.parse_args(argv)
    if a.json:
        a.output = "json"
    try:
        if a.sample:
            text, now = SAMPLE, dt.datetime(2026, 11, 10, 9, 0, tzinfo=UTC)
        else:
            if not a.events:
                p.print_usage(sys.stderr)
                print("error: give --events or --sample", file=sys.stderr)
                return 3
            with open(a.events, newline="", encoding="utf-8-sig") as fh:
                text = fh.read()
            now = parse_ts(a.as_of, "--as-of") or dt.datetime.now(UTC)
        if a.warn_hours < 0:
            raise ValueError("--warn-hours must not be negative")
        out = run(text, now, dt.timedelta(hours=a.warn_hours), a.small_enterprise)
    except (OSError, ValueError, csv.Error) as e:
        if a.output == "json":
            print(json.dumps({"verdict": "INVALID_INPUT", "errors": [str(e)]}, indent=2))
        else:
            print(f"error: {e}", file=sys.stderr)
        return 3
    print(json.dumps(out, indent=2) if a.output == "json" else render(out))
    return EXIT[out["verdict"]]


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/cra_scope_classifier.py (inlined — save as cra_scope_classifier.py to run)

```python
#!/usr/bin/env python3
"""Classify a product portfolio under the EU Cyber Resilience Act (Regulation (EU) 2024/2847).

For every product in the inventory this answers the questions a CRA programme
has to settle before anything else: is it in scope, who is the manufacturer,
which class is it (default, important class I or II, critical), which
conformity assessment routes are open, is it a legacy product that only owes
Article 14 reporting, is the support period long enough, and which CSIRT
receives its Article 14 reports.

Findings
  ROUTE_NOT_ALLOWED        planned conformity route is not open for the class (Art 32)          BLOCKER
  SUPPORT_TOO_SHORT        support period under 5 years while expected use is 5+ (Art 13(8))     BLOCKER
  REPORTING_CSIRT_UNKNOWN  no Member State to route Article 14 reports to (Art 14(7))           BLOCKER
  NO_PLANNED_ROUTE         in-scope product with no conformity route chosen yet                  HIGH
  SUPPORT_BELOW_USE        support period shorter than the expected use time (Art 13(8))         HIGH
  SUPPORT_NOT_JUSTIFIED    support period set with no written basis (Art 13(8), Annex VII 4)     MEDIUM
  CORE_FUNCTION_UNCLEAR    Annex III/IV category given without saying it is the core function    MEDIUM
  TREATED_AS_MANUFACTURER  importer, distributor or modifier takes manufacturer duties (Art 21/22) INFO
  STEWARD_DUTIES           open-source steward: Art 24 policy, limited Art 14 duties             INFO
  LEGACY_REPORTING_ONLY    placed before 11 Dec 2027, not substantially modified: Art 14 only     INFO
  OUT_OF_SCOPE             excluded by Art 2 or not supplied in a commercial activity            INFO

Inventory CSV columns (one row per product; blank means unknown):
  product, role, sector_regulation, data_connection, commercial, annex_category,
  core_function, harmonised_standards_full, eucc_substantial, foss_docs_public,
  planned_route, placed_on_market, substantially_modified, support_years,
  expected_use_years, support_basis, main_establishment, authorised_rep_ms,
  importer_ms, distributor_ms, most_users_ms

  role               manufacturer | importer | distributor | own_brand | modifier | steward
  sector_regulation  none | mdr | ivdr | vehicle | aviation | marine | defence | classified | spare_part
  commercial         yes | no      (no = not made available in a commercial activity, e.g. non-monetised FOSS)
  annex_category     an id from --list-categories, e.g. III-I-11 (operating systems), III-II-2, IV-3
  planned_route      A | B+C | H | EUCC

Deterministic, stdlib only, no network. Classification is the manufacturer's
own determination; a notified body or market surveillance authority can read a
borderline category differently, so every class call names the Annex entry.

Exit codes:
    0  no findings above INFO
    2  HIGH or MEDIUM findings
    3  invalid input
    4  at least one BLOCKER
"""

import argparse
import csv
import datetime as dt
import io
import json
import sys

APPLICATION_DATE = dt.date(2027, 12, 11)   # Art 71(2): general application
REPORTING_DATE = dt.date(2026, 9, 11)      # Art 71(2): Article 14 applies
MIN_SUPPORT_YEARS = 5                      # Art 13(8), third subparagraph

# Annex III (important products) and Annex IV (critical products), Regulation (EU) 2024/2847.
# Technical descriptions: Commission Implementing Regulation (EU) 2025/2392.
CATEGORIES = {
    "III-I-1": ("IMPORTANT_I", "Identity management systems and privileged access management software and hardware, incl. authentication and access control readers (incl. biometric)"),
    "III-I-2": ("IMPORTANT_I", "Standalone and embedded browsers"),
    "III-I-3": ("IMPORTANT_I", "Password managers"),
    "III-I-4": ("IMPORTANT_I", "Software that searches for, removes, or quarantines malicious software"),
    "III-I-5": ("IMPORTANT_I", "Products with digital elements with the function of virtual private network (VPN)"),
    "III-I-6": ("IMPORTANT_I", "Network management systems"),
    "III-I-7": ("IMPORTANT_I", "Security information and event management (SIEM) systems"),
    "III-I-8": ("IMPORTANT_I", "Boot managers"),
    "III-I-9": ("IMPORTANT_I", "Public key infrastructure and digital certificate issuance software"),
    "III-I-10": ("IMPORTANT_I", "Physical and virtual network interfaces"),
    "III-I-11": ("IMPORTANT_I", "Operating systems"),
    "III-I-12": ("IMPORTANT_I", "Routers, modems intended for the connection to the internet, and switches"),
    "III-I-13": ("IMPORTANT_I", "Microprocessors with security-related functionalities"),
    "III-I-14": ("IMPORTANT_I", "Microcontrollers with security-related functionalities"),
    "III-I-15": ("IMPORTANT_I", "ASICs and FPGAs with security-related functionalities"),
    "III-I-16": ("IMPORTANT_I", "Smart home general purpose virtual assistants"),
    "III-I-17": ("IMPORTANT_I", "Smart home products with security functionalities (smart door locks, security cameras, baby monitoring systems, alarm systems)"),
    "III-I-18": ("IMPORTANT_I", "Internet connected toys (Directive 2009/48/EC) with social interactive or location tracking features"),
    "III-I-19": ("IMPORTANT_I", "Personal wearables with health monitoring (not covered by Reg 2017/745 or 2017/746) or intended for use by and for children"),
    "III-II-1": ("IMPORTANT_II", "Hypervisors and container runtime systems that support virtualised execution of operating systems and similar environments"),
    "III-II-2": ("IMPORTANT_II", "Firewalls, intrusion detection and prevention systems"),
    "III-II-3": ("IMPORTANT_II", "Tamper-resistant microprocessors"),
    "III-II-4": ("IMPORTANT_II", "Tamper-resistant microcontrollers"),
    "IV-1": ("CRITICAL", "Hardware Devices with Security Boxes"),
    "IV-2": ("CRITICAL", "Smart meter gateways within smart metering systems and other devices for advanced security purposes, incl. secure cryptoprocessing"),
    "IV-3": ("CRITICAL", "Smartcards or similar devices, including secure elements"),
}

EXCLUSIONS = {
    "mdr": "Art 2(2): medical devices under Regulation (EU) 2017/745. Cybersecurity is regulated there instead (MDR Annex I, 17.2 and 17.4)",
    "ivdr": "Art 2(2): in vitro diagnostic devices under Regulation (EU) 2017/746 (IVDR Annex I, 16.2 and 16.4)",
    "vehicle": "Art 2(2): products covered by Regulation (EU) 2019/2144 (vehicle type-approval)",
    "aviation": "Art 2(3): products certified under Regulation (EU) 2018/1139",
    "marine": "Art 2(4): equipment within Directive 2014/90/EU (marine equipment)",
    "defence": "Art 2(7): developed or modified exclusively for national security or defence",
    "classified": "Art 2(7): specifically designed to process classified information",
    "spare_part": "Art 2(6): spare part replacing an identical component, made to the same specifications",
}

ROUTES = {
    # Art 32(1): default products; Art 32(2): class I; Art 32(3): class II; Art 32(4): critical
    "DEFAULT": {"A", "B+C", "H", "EUCC"},
    "IMPORTANT_I": {"B+C", "H", "EUCC"},          # + A only with full harmonised standards / common specs / EUCC substantial
    "IMPORTANT_II": {"B+C", "H", "EUCC"},
    "CRITICAL": {"EUCC", "B+C", "H"},             # EUCC under Art 8(1) where a delegated act requires it; else Art 32(3)
}

ROLES = {"manufacturer", "importer", "distributor", "own_brand", "modifier", "steward"}
YES = {"yes", "y", "true", "1"}
NO = {"no", "n", "false", "0"}
SEVERITY_ORDER = ["BLOCKER", "HIGH", "MEDIUM", "INFO"]

SAMPLE = """product,role,sector_regulation,data_connection,commercial,annex_category,core_function,harmonised_standards_full,eucc_substantial,foss_docs_public,planned_route,placed_on_market,substantially_modified,support_years,expected_use_years,support_basis,main_establishment,authorised_rep_ms,importer_ms,distributor_ms,most_users_ms
GaitCam Home (consumer fall-alert camera),manufacturer,none,yes,yes,III-I-17,yes,no,no,,A,2028-03-01,,5,8,,DE,,,,
GaitCam Pro (MDR class IIa software),manufacturer,mdr,yes,yes,,,,,,,2024-05-01,,,,,DE,,,,
Clinic Gateway Router,manufacturer,none,yes,yes,III-I-12,yes,no,no,,B+C,2028-06-01,,7,7,Router fleet data: median 7.2 years in field,DE,,,,
EdgeGuard Firewall (rebranded OEM),own_brand,none,yes,yes,III-II-2,yes,no,no,,A,2028-01-15,,5,5,,,,AT,,
Sensor SDK v3 (legacy),manufacturer,none,yes,yes,,,,,,,2025-02-01,no,3,6,,,,,,
Community parser library,steward,none,yes,no,,,,,,,,,,,,NL,,,,
"""


def norm(v):
    return (v or "").strip()


def yes(v):
    return norm(v).lower() in YES


def no(v):
    return norm(v).lower() in NO


def parse_date(v, field):
    v = norm(v)
    if not v:
        return None
    try:
        return dt.date.fromisoformat(v)
    except ValueError:
        raise ValueError(f"{field}: '{v}' is not a YYYY-MM-DD date")


def parse_num(v, field):
    v = norm(v)
    if not v:
        return None
    try:
        n = float(v)
    except ValueError:
        raise ValueError(f"{field}: '{v}' is not a number")
    if n < 0:
        raise ValueError(f"{field}: '{v}' is negative")
    return n


def reporting_csirt(row):
    """Art 14(7): main establishment, then authorised representative, importer, distributor, most users."""
    for col, basis in (("main_establishment", "main establishment in the Union"),
                       ("authorised_rep_ms", "authorised representative (no EU main establishment)"),
                       ("importer_ms", "importer (no EU establishment or authorised representative)"),
                       ("distributor_ms", "distributor (no EU establishment, representative or importer)"),
                       ("most_users_ms", "Member State with the most users")):
        ms = norm(row.get(col)).upper()
        if ms:
            return ms, basis
    return None, None


def classify(row, line, as_of):
    name = norm(row.get("product")) or f"row {line}"
    role = norm(row.get("role")).lower() or "manufacturer"
    if role not in ROLES:
        raise ValueError(f"row {line} ({name}): role '{role}' is not one of {sorted(ROLES)}")
    findings = []

    def add(sev, code, msg, ref):
        findings.append({"severity": sev, "code": code, "message": msg, "ref": ref})

    result = {"product": name, "role": role, "in_scope": True, "class": None, "allowed_routes": [],
              "legacy": False, "reporting_csirt": None, "obligations": [], "findings": findings}

    sector = norm(row.get("sector_regulation")).lower() or "none"
    if sector != "none":
        if sector not in EXCLUSIONS:
            raise ValueError(f"row {line} ({name}): sector_regulation '{sector}' is not one of none, {', '.join(EXCLUSIONS)}")
        result["in_scope"] = False
        add("INFO", "OUT_OF_SCOPE", EXCLUSIONS[sector], "Art 2")
        return result
    if no(row.get("data_connection")):
        result["in_scope"] = False
        add("INFO", "OUT_OF_SCOPE", "no direct or indirect logical or physical data connection to a device or network", "Art 2(1)")
        return result

    if role == "steward":
        result["in_scope"] = False
        result["class"] = "STEWARD"
        result["obligations"] = ["Art 24(1) documented cybersecurity policy", "Art 24(2) cooperate with market surveillance",
                                 "Art 14(1) report actively exploited vulnerabilities to the extent involved in development",
                                 "Art 14(3) and 14(8) for severe incidents on infrastructure the steward provides"]
        add("INFO", "STEWARD_DUTIES", "open-source software steward: no CE marking; Article 24 duties apply from 11 Dec 2027, and Art 64 fines do not apply to stewards (Art 64(10)(b))", "Art 24, Art 64(10)(b)")
        csirt, basis = reporting_csirt(row)
        result["reporting_csirt"] = {"member_state": csirt, "basis": basis} if csirt else None
        return result
    if no(row.get("commercial")):
        result["in_scope"] = False
        add("INFO", "OUT_OF_SCOPE", "not made available in the course of a commercial activity (e.g. FOSS not monetised by its publisher); re-check if you charge, gate updates or monetise data", "Art 3(22), recitals 18-19")
        return result

    if role in {"own_brand", "modifier"} or (role in {"importer", "distributor"} and yes(row.get("substantially_modified"))):
        ref = "Art 21" if role in {"own_brand", "importer", "distributor"} else "Art 22"
        add("INFO", "TREATED_AS_MANUFACTURER", f"role '{role}' carries the manufacturer's obligations (Arts 13 and 14)", ref)
        result["role"] = f"{role} (manufacturer duties)"
    elif role == "importer":
        result["obligations"].append("Art 19: check CE marking, EU DoC, technical documentation and manufacturer contact before placing on the market")
    elif role == "distributor":
        result["obligations"].append("Art 20: check CE marking and that manufacturer and importer met their duties before making available")

    # Class (Art 7, Art 8, Annex III/IV)
    cat = norm(row.get("annex_category")).upper()
    klass = "DEFAULT"
    if cat:
        if cat not in CATEGORIES:
            raise ValueError(f"row {line} ({name}): annex_category '{cat}' unknown; see --list-categories")
        if no(row.get("core_function")):
            add("INFO", "INTEGRATED_ONLY", f"{cat} is integrated but is not the core function: integration alone does not make the host product important", "Art 7(1)")
        else:
            klass = CATEGORIES[cat][0]
            if not yes(row.get("core_function")):
                add("MEDIUM", "CORE_FUNCTION_UNCLEAR", f"{cat} assumed to be the core function; confirm against the technical description", "Art 7(1), Implementing Reg (EU) 2025/2392")
    result["class"] = klass
    result["annex_entry"] = f"{cat}: {CATEGORIES[cat][1]}" if cat else None

    # Legacy (Art 69(2)-(3))
    placed = parse_date(row.get("placed_on_market"), f"row {line} placed_on_market")
    if placed and placed < APPLICATION_DATE and not yes(row.get("substantially_modified")):
        result["legacy"] = True
        add("INFO", "LEGACY_REPORTING_ONLY", f"placed on the market {placed}, before 11 Dec 2027: only Article 14 reporting applies unless substantially modified from that date. Units of the same type first placed after 11 Dec 2027 need full conformity", "Art 69(2)-(3)")

    # Conformity route (Art 32)
    if not result["legacy"]:
        allowed = set(ROUTES[klass])
        if klass == "IMPORTANT_I" and (yes(row.get("harmonised_standards_full")) or yes(row.get("eucc_substantial"))):
            allowed.add("A")
        if klass in {"IMPORTANT_I", "IMPORTANT_II"} and yes(row.get("foss_docs_public")):
            allowed.add("A")
        result["allowed_routes"] = sorted(allowed)
        route = norm(row.get("planned_route")).upper().replace(" ", "")
        if not route:
            add("HIGH", "NO_PLANNED_ROUTE", f"choose a conformity route before {APPLICATION_DATE}; open routes: {', '.join(sorted(allowed))}", "Art 32")
        elif route not in {"A", "B+C", "H", "EUCC"}:
            raise ValueError(f"row {line} ({name}): planned_route '{route}' is not A, B+C, H or EUCC")
        elif route not in allowed:
            why = {"IMPORTANT_I": "module A needs harmonised standards, common specifications or an EUCC scheme at 'substantial' applied in full; none is applied in full",
                   "IMPORTANT_II": "class II always needs a notified body (B+C or H) or an EUCC certificate at 'substantial'",
                   "CRITICAL": "critical products need EUCC where a delegated act under Art 8(1) requires it, otherwise B+C or H"}.get(klass, "")
            add("BLOCKER", "ROUTE_NOT_ALLOWED", f"planned route {route} is not open for {klass}: {why}", "Art 32(2)-(4)")
        result["obligations"] += ["Annex I Part I and Part II", "technical documentation (Annex VII)", "EU declaration of conformity and CE marking (Arts 28, 30)", "user information (Annex II)"]

    # Support period (Art 13(8))
    support = parse_num(row.get("support_years"), f"row {line} support_years")
    use = parse_num(row.get("expected_use_years"), f"row {line} expected_use_years")
    if support is not None and not result["legacy"]:
        if support < MIN_SUPPORT_YEARS and (use is None or use >= MIN_SUPPORT_YEARS):
            add("BLOCKER", "SUPPORT_TOO_SHORT", f"support period {support:g} years is under the 5-year minimum and the expected use time is {'unknown' if use is None else f'{use:g} years'}", "Art 13(8)")
        elif use is not None and support < use:
            add("HIGH", "SUPPORT_BELOW_USE", f"support period {support:g} years is shorter than the expected use time of {use:g} years; the period must reflect expected use", "Art 13(8), second subparagraph")
        if not norm(row.get("support_basis")):
            add("MEDIUM", "SUPPORT_NOT_JUSTIFIED", "record the information used to set the support period (expected use, comparable products, component support)", "Art 13(8), Annex VII point 4")

    # Reporting route (Art 14(7)) -- live since 11 Sep 2026 for every in-scope product, legacy included
    csirt, basis = reporting_csirt(row)
    if csirt:
        result["reporting_csirt"] = {"member_state": csirt, "basis": basis}
    else:
        sev = "BLOCKER" if as_of >= REPORTING_DATE else "HIGH"
        add(sev, "REPORTING_CSIRT_UNKNOWN", "no Member State given for main establishment, authorised representative, importer, distributor or most users; Article 14 reports cannot be routed", "Art 14(7)")
    result["obligations"].insert(0, "Art 14 reporting (actively exploited vulnerabilities, severe incidents) via the ENISA Single Reporting Platform")
    return result


def run(text, as_of):
    rows = list(csv.DictReader(io.StringIO(text)))
    if not rows:
        raise ValueError("inventory has no rows")
    if "product" not in (rows[0].keys() if rows else []):
        raise ValueError("inventory needs at least a 'product' column")
    products = [classify(r, i + 2, as_of) for i, r in enumerate(rows)]
    counts = {s: 0 for s in SEVERITY_ORDER}
    for p in products:
        for f in p["findings"]:
            counts[f["severity"]] += 1
    verdict = "BLOCKED" if counts["BLOCKER"] else "FINDINGS" if counts["HIGH"] or counts["MEDIUM"] else "CLEAR"
    classes = {}
    for p in products:
        key = p["class"] if p["in_scope"] else ("STEWARD" if p["class"] == "STEWARD" else "OUT_OF_SCOPE")
        classes[key] = classes.get(key, 0) + 1
    return {"verdict": verdict, "as_of": as_of.isoformat(),
            "days_to_full_application": (APPLICATION_DATE - as_of).days,
            "reporting_in_force": as_of >= REPORTING_DATE,
            "summary": {"products": len(products), "classes": classes, "findings": counts},
            "products": products}


def render(out):
    lines = [f"CRA scope: {out['verdict']}  (as of {out['as_of']}; "
             f"{'Art 14 reporting IN FORCE' if out['reporting_in_force'] else 'Art 14 not yet in force'}; "
             f"{out['days_to_full_application']} days to 11 Dec 2027)", ""]
    for p in out["products"]:
        scope = p["class"] if p["in_scope"] else ("STEWARD" if p["class"] == "STEWARD" else "OUT OF SCOPE")
        tag = " [legacy: Art 14 only]" if p["legacy"] else ""
        lines.append(f"- {p['product']}: {scope}{tag}  role={p['role']}")
        if p.get("annex_entry"):
            lines.append(f"    annex: {p['annex_entry']}")
        if p["allowed_routes"]:
            lines.append(f"    open routes: {', '.join(p['allowed_routes'])}")
        if p["reporting_csirt"]:
            lines.append(f"    Art 14 reports: CSIRT of {p['reporting_csirt']['member_state']} ({p['reporting_csirt']['basis']})")
        for f in sorted(p["findings"], key=lambda f: SEVERITY_ORDER.index(f["severity"])):
            lines.append(f"    {f['severity']:<7} {f['code']}: {f['message']} [{f['ref']}]")
    s = out["summary"]
    lines += ["", f"{s['products']} products: " + ", ".join(f"{k} {v}" for k, v in sorted(s["classes"].items())),
              "Findings: " + ", ".join(f"{k} {v}" for k, v in s["findings"].items()),
              "Self-classification only: a notified body or market surveillance authority may read a borderline category differently."]
    return "\n".join(lines)


EXIT = {"CLEAR": 0, "FINDINGS": 2, "BLOCKED": 4}


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__.split("\n\n")[0],
                                epilog="Exit codes: 0 clear, 2 findings, 3 invalid input, 4 blocked.")
    p.add_argument("--inventory", help="product inventory CSV (columns in the module docstring)")
    p.add_argument("--as-of", help="evaluation date YYYY-MM-DD (default: today)")
    p.add_argument("--list-categories", action="store_true", help="print the Annex III/IV category ids and exit")
    p.add_argument("--sample", action="store_true", help="run on a built-in example portfolio")
    p.add_argument("--output", choices=["text", "json"], default="text")
    p.add_argument("--json", action="store_true", help="shorthand for --output json")
    a = p.parse_args(argv)
    if a.json:
        a.output = "json"
    if a.list_categories:
        if a.output == "json":
            print(json.dumps({k: {"class": c, "name": n} for k, (c, n) in CATEGORIES.items()}, indent=2))
        else:
            for k, (c, n) in CATEGORIES.items():
                print(f"{k:<10} {c:<13} {n}")
        return 0
    try:
        if a.sample:
            text, as_of = SAMPLE, dt.date(2026, 11, 10)
        else:
            if not a.inventory:
                p.print_usage(sys.stderr)
                print("error: give --inventory, --list-categories or --sample", file=sys.stderr)
                return 3
            with open(a.inventory, newline="", encoding="utf-8-sig") as fh:
                text = fh.read()
            as_of = parse_date(a.as_of, "--as-of") or dt.date.today()
        out = run(text, as_of)
    except (OSError, ValueError, csv.Error) as e:
        if a.output == "json":
            print(json.dumps({"verdict": "INVALID_INPUT", "errors": [str(e)]}, indent=2))
        else:
            print(f"error: {e}", file=sys.stderr)
        return 3
    print(json.dumps(out, indent=2) if a.output == "json" else render(out))
    return EXIT[out["verdict"]]


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/sbom_check.py (inlined — save as sbom_check.py to run)

```python
#!/usr/bin/env python3
"""Check that an SBOM meets the CRA floor: machine-readable, commonly used format, top-level dependencies covered.

Annex I Part II(1) of Regulation (EU) 2024/2847 requires manufacturers to
identify and document vulnerabilities and components, "including by drawing up
a software bill of materials in a commonly used and machine-readable format
covering at the very least the top-level dependencies of the products". The
SBOM goes in the technical documentation (Annex VII(2), and on request (8)).
This script reads a CycloneDX JSON or SPDX 2.x JSON file and checks that floor,
plus the fields you need to match components against vulnerability feeds.

Findings
  UNKNOWN_FORMAT          not CycloneDX JSON or SPDX JSON: not a commonly used machine-readable SBOM    BLOCKER
  NO_PRIMARY_COMPONENT    the SBOM does not say which product it describes                              BLOCKER
  NO_TOP_LEVEL_DEPENDENCIES  no dependency relationship from the product to its components            BLOCKER
  NO_COMPONENTS           no components listed                                                         BLOCKER
  MISSING_VERSION         components without a version: vulnerabilities cannot be matched              HIGH
  DANGLING_REFERENCE      a dependency points at a component that is not in the SBOM                   HIGH
  LOW_IDENTIFIER_COVERAGE fewer than --min-id-coverage of components carry a purl or CPE              MEDIUM
  NO_SUPPLIER             components without a supplier or author                                      MEDIUM
  NO_TIMESTAMP            no creation timestamp: you cannot tell which build it describes              MEDIUM
  NO_HASHES               no component carries a hash                                                  INFO

The CRA does not prescribe a format yet; the Commission may by implementing act
(Art 13(24)). Field expectations here follow common practice (NTIA minimum
elements, BSI TR-03183-2). Deterministic, stdlib only, no network.

Exit codes:
    0  PASS
    2  findings below BLOCKER
    3  invalid input (not JSON, unreadable)
    4  FAIL (a BLOCKER)
"""

import argparse
import json
import sys

SEVERITY_ORDER = ["BLOCKER", "HIGH", "MEDIUM", "INFO"]

SAMPLE = {
    "bomFormat": "CycloneDX",
    "specVersion": "1.6",
    "metadata": {
        "timestamp": "2026-11-02T10:00:00Z",
        "component": {"type": "firmware", "bom-ref": "pkg:generic/clinic-gateway@4.2.1",
                      "name": "clinic-gateway", "version": "4.2.1",
                      "supplier": {"name": "Example GmbH"}},
    },
    "components": [
        {"bom-ref": "pkg:generic/openssl@3.0.15", "name": "openssl", "version": "3.0.15",
         "purl": "pkg:generic/openssl@3.0.15", "supplier": {"name": "OpenSSL Foundation"},
         "hashes": [{"alg": "SHA-256", "content": "23c666d0edf20f14249b3d8f0368acaee9ab585b09e1de82107c66e1f3ec9533"}]},
        {"bom-ref": "pkg:generic/busybox@1.36.1", "name": "busybox", "version": "1.36.1",
         "purl": "pkg:generic/busybox@1.36.1"},
        {"bom-ref": "pkg:generic/vendor-blob", "name": "wifi-firmware-blob"},
    ],
    "dependencies": [
        {"ref": "pkg:generic/clinic-gateway@4.2.1",
         "dependsOn": ["pkg:generic/openssl@3.0.15", "pkg:generic/busybox@1.36.1", "pkg:generic/vendor-blob"]},
        {"ref": "pkg:generic/busybox@1.36.1", "dependsOn": ["pkg:generic/musl@1.2.4"]},
    ],
}


def cyclonedx(doc):
    meta = doc.get("metadata") or {}
    primary = meta.get("component") or {}
    comps = doc.get("components") or []
    root = primary.get("bom-ref")
    refs = {c.get("bom-ref") for c in comps if c.get("bom-ref")}
    if root:
        refs.add(root)
    deps = doc.get("dependencies") or []
    top = []
    for d in deps:
        if root and d.get("ref") == root:
            top = list(d.get("dependsOn") or [])
    dangling = sorted({t for d in deps for t in (d.get("dependsOn") or []) if t not in refs})
    items = []
    for c in comps:
        items.append({"name": c.get("name") or "?", "version": c.get("version"),
                      "identified": bool(c.get("purl") or c.get("cpe")),
                      "supplier": bool(c.get("supplier") or c.get("author") or c.get("authors") or c.get("manufacturer")),
                      "hashed": bool(c.get("hashes"))})
    return {"format": f"CycloneDX {doc.get('specVersion', '?')}", "primary": primary.get("name") if primary else None,
            "primary_ref": root, "timestamp": meta.get("timestamp"), "components": items,
            "top_level": top, "dangling": dangling}


def spdx(doc):
    pkgs = doc.get("packages") or []
    rels = doc.get("relationships") or []
    ids = {p.get("SPDXID") for p in pkgs}
    described = list(doc.get("documentDescribes") or [])
    described += [r.get("relatedSpdxElement") for r in rels
                  if r.get("spdxElementId") == "SPDXRef-DOCUMENT" and r.get("relationshipType") == "DESCRIBES"]
    root = described[0] if described else None
    top = []
    for r in rels:
        t = r.get("relationshipType")
        if root and r.get("spdxElementId") == root and t in {"DEPENDS_ON", "CONTAINS", "STATIC_LINK", "DYNAMIC_LINK"}:
            top.append(r.get("relatedSpdxElement"))
        if root and r.get("relatedSpdxElement") == root and t in {"DEPENDENCY_OF", "CONTAINED_BY"}:
            top.append(r.get("spdxElementId"))
    dangling = sorted({r.get(k) for r in rels for k in ("spdxElementId", "relatedSpdxElement")
                       if r.get(k) and r.get(k) != "SPDXRef-DOCUMENT" and r.get(k) not in ids
                       and not str(r.get(k)).startswith("DocumentRef-") and r.get(k) not in {"NOASSERTION", "NONE"}})
    items = []
    for p in pkgs:
        if p.get("SPDXID") == root:
            continue
        refs = p.get("externalRefs") or []
        items.append({"name": p.get("name") or "?", "version": p.get("versionInfo"),
                      "identified": any(r.get("referenceType") in {"purl", "cpe22Type", "cpe23Type"} for r in refs),
                      "supplier": bool(p.get("supplier") and p.get("supplier") != "NOASSERTION"),
                      "hashed": bool(p.get("checksums"))})
    root_pkg = next((p for p in pkgs if p.get("SPDXID") == root), None)
    return {"format": doc.get("spdxVersion", "SPDX"), "primary": root_pkg.get("name") if root_pkg else root,
            "primary_ref": root, "timestamp": (doc.get("creationInfo") or {}).get("created"),
            "components": items, "top_level": top, "dangling": dangling}


def check(doc, min_cov):
    findings = []

    def add(sev, code, msg):
        findings.append({"severity": sev, "code": code, "message": msg})

    if not isinstance(doc, dict):
        add("BLOCKER", "UNKNOWN_FORMAT", "top level is not a JSON object")
        return {"verdict": "FAIL", "format": None, "findings": findings}
    if doc.get("bomFormat") == "CycloneDX":
        info = cyclonedx(doc)
    elif str(doc.get("spdxVersion", "")).startswith("SPDX-2"):
        info = spdx(doc)
    else:
        add("BLOCKER", "UNKNOWN_FORMAT", "neither CycloneDX JSON (bomFormat) nor SPDX 2.x JSON (spdxVersion); export one of them")
        return {"verdict": "FAIL", "format": None, "findings": findings}

    comps = info["components"]
    n = len(comps)
    if not info["primary_ref"]:
        add("BLOCKER", "NO_PRIMARY_COMPONENT", "no metadata.component (CycloneDX) or DESCRIBES relationship (SPDX): the SBOM does not name the product")
    if n == 0:
        add("BLOCKER", "NO_COMPONENTS", "no components listed")
    if info["primary_ref"] and not info["top_level"]:
        add("BLOCKER", "NO_TOP_LEVEL_DEPENDENCIES", "nothing links the product to its components; Annex I Part II(1) requires at least the top-level dependencies")
    if info["dangling"]:
        add("HIGH", "DANGLING_REFERENCE", f"{len(info['dangling'])} referenced component(s) not described: {', '.join(info['dangling'][:5])}")
    no_ver = [c["name"] for c in comps if not c["version"]]
    if no_ver:
        add("HIGH", "MISSING_VERSION", f"{len(no_ver)} of {n} components have no version: {', '.join(no_ver[:5])}")
    cov = sum(c["identified"] for c in comps) / n if n else 0.0
    if n and cov < min_cov:
        add("MEDIUM", "LOW_IDENTIFIER_COVERAGE", f"{cov:.0%} of components carry a purl or CPE (want {min_cov:.0%}); unidentified components cannot be matched to advisories")
    no_sup = sum(not c["supplier"] for c in comps)
    if no_sup:
        add("MEDIUM", "NO_SUPPLIER", f"{no_sup} of {n} components have no supplier or author")
    if not info["timestamp"]:
        add("MEDIUM", "NO_TIMESTAMP", "no creation timestamp")
    if n and not any(c["hashed"] for c in comps):
        add("INFO", "NO_HASHES", "no component hashes; integrity cannot be checked against the shipped artefacts")

    findings.sort(key=lambda f: SEVERITY_ORDER.index(f["severity"]))
    sev = {f["severity"] for f in findings}
    verdict = "FAIL" if "BLOCKER" in sev else "FINDINGS" if sev & {"HIGH", "MEDIUM"} else "PASS"
    return {"verdict": verdict, "format": info["format"], "product": info["primary"],
            "summary": {"components": n, "top_level_dependencies": len(info["top_level"]),
                        "identifier_coverage": round(cov, 3), "with_version": n - len(no_ver)},
            "findings": findings}


def render(out):
    lines = [f"SBOM check: {out['verdict']}  ({out.get('format') or 'unknown format'}"
             + (f", product: {out['product']})" if out.get("product") else ")")]
    if "summary" in out:
        s = out["summary"]
        lines.append(f"{s['components']} components, {s['top_level_dependencies']} top-level dependencies, "
                     f"{s['identifier_coverage']:.0%} with purl/CPE, {s['with_version']} with version")
    lines.append("")
    for f in out["findings"]:
        lines.append(f"{f['severity']:<7} {f['code']}: {f['message']}")
    if not out["findings"]:
        lines.append("Meets the Annex I Part II(1) floor. Keep it with the technical documentation (Annex VII(2)).")
    return "\n".join(lines)


EXIT = {"PASS": 0, "FINDINGS": 2, "FAIL": 4}


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__.split("\n\n")[0],
                                epilog="Exit codes: 0 pass, 2 findings, 3 invalid input, 4 fail.")
    p.add_argument("--sbom", help="CycloneDX JSON or SPDX 2.x JSON file")
    p.add_argument("--min-id-coverage", type=float, default=0.9, help="share of components that need a purl or CPE (default 0.9)")
    p.add_argument("--sample", action="store_true", help="run on a built-in CycloneDX example")
    p.add_argument("--output", choices=["text", "json"], default="text")
    p.add_argument("--json", action="store_true", help="shorthand for --output json")
    a = p.parse_args(argv)
    if a.json:
        a.output = "json"
    if not 0 <= a.min_id_coverage <= 1:
        print("error: --min-id-coverage must be between 0 and 1", file=sys.stderr)
        return 3
    try:
        if a.sample:
            doc = SAMPLE
        else:
            if not a.sbom:
                p.print_usage(sys.stderr)
                print("error: give --sbom or --sample", file=sys.stderr)
                return 3
            with open(a.sbom, encoding="utf-8-sig") as fh:
                doc = json.load(fh)
    except (OSError, json.JSONDecodeError) as e:
        msg = f"cannot read SBOM as JSON: {e}"
        print(json.dumps({"verdict": "INVALID_INPUT", "errors": [msg]}, indent=2) if a.output == "json" else f"error: {msg}",
              file=sys.stdout if a.output == "json" else sys.stderr)
        return 3
    out = check(doc, a.min_id_coverage)
    print(json.dumps(out, indent=2) if a.output == "json" else render(out))
    return EXIT[out["verdict"]]


if __name__ == "__main__":
    sys.exit(main())
```
