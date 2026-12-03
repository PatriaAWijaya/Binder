---
name: medical-device-software
description: Use for any question about the software inside a medical device, SaMD or regulated health app - which IEC 62304 safety class (A/B/C) it is and how much process and documentation that class needs, what to record about open-source or third-party libraries (SOUP, SBOM), trace matrix and release testing, IEC 81001-5-1 security, or the FDA documentation level and 524B cyber-device duties. Checks the user's files with four scripts that cite the clause.
argument-hint: "[software inventory CSV | lifecycle assessment CSV | SOUP register CSV + SBOM | trace matrix CSV]"
license: MIT
metadata:
  version: 1.0.0
  build_pattern: "Four deterministic stdlib scripts with blocking exit codes (IEC 62304 4.3 classifier with FDA documentation level and 524B cyber-device check, class-scoped lifecycle gap check with IEC 81001-5-1, SOUP register and SBOM cross-check, trace matrix release gate); clause claims labelled primary-verified, secondary-agreed or unverified"
  distinct_from: "mdr-745-specialist (MDR device class, technical documentation); fda-consultant-specialist (submission pathway); risk-management-specialist (ISO 14971 file); cra-readiness (CRA, which excludes medical devices); regulatory-affairs-head (strategy)"
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `references/classification_and_documentation_levels.md`
- `references/lifecycle_requirements_by_class.md`
- `references/secure_lifecycle_81001_5_1.md`
- `references/soup_and_traceability.md`
- `assets/lifecycle_assessment.example.csv`
- `assets/sbom.example.cdx.json`
- `assets/software_inventory.example.csv`
- `assets/soup_register.example.csv`
- `assets/trace_matrix.example.csv`
- `scripts/lifecycle_gap_check.py`
- `scripts/software_safety_classifier.py`
- `scripts/soup_register_check.py`
- `scripts/trace_matrix_check.py`

Save the scripts together in one folder before running them.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.

- None. Every file in the upstream skill directory other than SKILL.md is inlined above.

References to other skills (paths starting with `../` or naming another skill) are left as written; they resolve to that skill's own staged file in the catalog.


# Medical Device Software

> **Portability:** 4 stdlib scripts, no network. Fill CSVs, run, keep the output with the software file.
> **Not a conformity assessment.** IEC 62304 is paywalled: clause markers here come from two agreeing secondary sources (🟡) and your licensed copy prevails. A notified body or FDA reviewer can read a borderline call differently.

Software files fail review in the same places: a class claimed lower than the
harm allows, an "external" risk control that lives in the same software system,
a SOUP list with "latest" as the version and no anomaly review, a trace matrix
with risk controls nobody tested, and security treated as an afterthought.
Three classifications get confused, and they use different inputs:

| Question | Decided by | Assessed |
|---|---|---|
| IEC 62304 class A/B/C (which activities) | worst-case harm, clause 4.3 + A1 Fig. 3 | **after** risk controls external to the software system |
| FDA Basic / Enhanced (what you submit) | probable risk of death or serious injury | **before** any risk controls |
| FD&C Act 524B cyber device | software + any internet-capable path (USB counts) | not risk-based |

## Workflow

```bash
# 1 - Classify: system and item classes, FDA level, cyber device?
python3 the `scripts/software_safety_classifier.py` section below --inventory assets/software_inventory.example.csv
# 2 - Gap check: is every activity the class requires done, with evidence?
python3 the `scripts/lifecycle_gap_check.py` section below --class B --security --assessment assets/lifecycle_assessment.example.csv
# 3 - SOUP: identified, specified, anomaly lists reviewed, in the SBOM?
python3 the `scripts/soup_register_check.py` section below --register assets/soup_register.example.csv --sbom assets/sbom.example.cdx.json --cyber-device
# 4 - Release: every requirement tested, every risk control verified?
python3 the `scripts/trace_matrix_check.py` section below --matrix assets/trace_matrix.example.csv --class C --release
```

Class first: steps 2 to 4 take the class from step 1. `--template` prints an
empty input; the `scripts/lifecycle_gap_check.py` section below --list --class X prints the required ids.

## The gates block on (exit 4)

1. A claimed class below what the harm allows, or an item below its system without a segregation rationale — 62304 4.3.
2. An external risk control used to lower the class that is not itself verified — 62304 4.3 (A1).
3. A required activity NOT MET, or NA where the clause is not conditional — the class table (A1 Table A.1).
4. A SOUP item with no exact version (8.1.2), no stated requirements (5.3.3/5.3.4) or no anomaly-list review (7.1.3) for class B/C, or past end of support with no plan.
5. A class B/C risk control with no hazard or no passing test (7.3.1, 7.3.3); with `--release`, any untested requirement or open failed result without an anomaly record (5.7, 5.8).
6. A cyber device with no vulnerability monitoring on a SOUP item — 524B(b)(1).

## Hard rules

- **Unassessed is not MET.** The gap check refuses a file that skips a required id.
- **Unclassified is class C.** Unknown inputs never round down.
- **Severity decides the class, not probability.** Only verified external controls lower it.
- **Class A still tests.** Software system testing (5.7) applies to every class since A1.
- **Mark the confidence.** 🟢 primary text checked · 🟡 secondary sources agree · 🔴 not verified. EN 62304 and EN IEC 81001-5-1 are not cited in the OJ under the MDR (🟡, checked through Decision 2026/2479 of 9 Nov 2026); never claim presumption of conformity from them, and re-check the list when a new amending decision appears.
- **Never sign or submit.** The scripts prepare evidence; the manufacturer's named people approve the class, the release and the submission.

## Scripts

| Script | Role | Exit codes |
|---|---|---|
| the `scripts/software_safety_classifier.py` section below | 62304 4.3 class per system and item, segregation, FDA documentation level, 524B cyber device | 0 classified · 2 findings · 3 bad input · 4 blocked |
| the `scripts/lifecycle_gap_check.py` section below | 62304 activities by class (+4.4 legacy), 81001-5-1 activities with `--security` | 0 ready · 2 gaps · 3 · 4 blocked |
| the `scripts/soup_register_check.py` section below | 8.1.2, 5.3.3/5.3.4, 7.1.3, end of support, 81001-5-1 risk-transfer category, SBOM cross-check (CycloneDX/SPDX) | 0 pass · 2 · 3 · 4 blocked |
| the `scripts/trace_matrix_check.py` section below | system → software requirement → test → result, risk control → hazard, release state | 0 pass · 2 · 3 · 4 blocked |

All support `--help`, `--sample`, `--template` and `--output json`.

## References and assets

- the `references/classification_and_documentation_levels.md` section below — 62304 class decision path, external controls, segregation, FDA Basic/Enhanced, 524B, EU status, Edition 2 (10 sources)
- the `references/lifecycle_requirements_by_class.md` section below — every clause by class, legacy software, regulatory standing (7 sources)
- the `references/secure_lifecycle_81001_5_1.md` section below — 81001-5-1 clause map, ISH1:2025 risk transfer, mapping to 524B and MDCG 2019-16 (7 sources)
- the `references/soup_and_traceability.md` section below — SOUP evidence by class, SBOM, what reviewers check in a trace matrix (8 sources)
- `assets/*.example.csv`, the `assets/sbom.example.cdx.json` section below — input formats, generated from each script's `--sample`

## references/classification_and_documentation_levels.md (inlined)

# Classification: IEC 62304 safety class, FDA documentation level, 524B cyber device

Three classifications sit on the same software and are routinely confused. They
use different inputs, so the same product can land in different places.

| Question | Framework | Input that decides it | Assessed |
|---|---|---|---|
| Which lifecycle activities are required? | IEC 62304:2006+A1:2015, 4.3 | worst-case harm the software can contribute to | **after** risk control measures external to the software system |
| How much software documentation goes into a US submission? | FDA, *Content of Premarket Submissions for Device Software Functions* (June 2023) | probable risk of death or serious injury from a failure or flaw | **before** risk control measures |
| Do the statutory cybersecurity requirements apply? | FD&C Act 524B (21 U.S.C. 360n-2) | software + internet connectivity + characteristics vulnerable to threats | not risk-based at all |

Confidence legend: 🟢 checked against the primary text · 🟡 two or more independent
secondary sources agree, primary is paywalled · 🔴 not verified, do not rely on it.

## 1. IEC 62304 software safety class (clause 4.3)

🟡 **Definitions.** Class A: no injury or damage to health is possible. Class B:
non-serious injury is possible. Class C: death or serious injury is possible.

🟡 **The Amendment 1 (2015) decision path (Figure 3).**

1. Can the software system contribute to a hazardous situation? No → **A**.
2. Yes → does it result in unacceptable risk once **risk control measures
   external to the software system** are considered? No → **A**.
3. Yes → what injury is possible? Non-serious → **B**; serious injury or death → **C**.

Until classification is done the software is treated as class C. Severity, not
probability of harm, decides the class.

🟡 **What counts as external.** External means outside the software system, not
outside the product: a hardware pressure-relief valve, a hardware watchdog, an
independent second system, a trained user's check. A monitor inside the same
software system does not lower its class. External measures must themselves be
verified, a human check typically by usability evaluation (IEC 62366-1).
`software_safety_classifier.py` refuses to use an unverified external control.

🟡 **Items and segregation.** A software system takes the class of its highest
item. Items inherit the system's class unless the architecture justifies a lower
one (weak or no coupling; strongest when the items run on separate hardware).
For class C the segregation necessary for risk control is clause 5.3.5. Without
documented segregation every item carries the highest class.

**Common misreadings found in published guides (and corrected here):**

- "Classify before any risk controls." That was the reading of the 2006 text;
  A1 explicitly lets external risk controls lower the class. One vendor guide
  checked for this skill (Greenlight Guru, 2026) still says classification is
  done before risk controls. The FDA documentation level, by contrast, really is
  assessed before risk controls; that is a different question.
- "Class A needs no testing." Since A1, software system testing (5.7) is
  required for class A.

## 2. FDA documentation level (Basic / Enhanced)

🟢 The June 2023 final guidance replaced the 2005 Major/Moderate/Minor "level of
concern". **Enhanced** documentation applies where a failure or flaw of any
device software function could present a hazardous situation with a probable
risk of death or serious injury to a patient, user or others in the environment
of use, **assessed prior to the implementation of risk control measures**. FDA
generally recommends Enhanced for Class III devices and device constituents of
combination products (a sponsor may justify otherwise). Basic applies everywhere
else. The level applies to the device as a whole.

🟢 What changes between the levels (FDA webinar deck, 20 July 2023):

| Element | Basic | Enhanced |
|---|---|---|
| Software Design Specification | keep in the DHF; FDA may request | submit, with traceability to the SRS |
| Development, configuration management, maintenance | IEC 62304 declaration of conformity **or** a process summary | the same **plus** the complete configuration management and maintenance plans |
| Testing | unit/integration/system summary; system test protocol and report | the same **plus** unit and integration test protocols and reports |

All other elements (level rationale, software description, risk management file,
SRS, architecture diagram, version history, unresolved anomalies) are the same
for both.

**Consequence the classifier flags (ENHANCED_GAP):** a team that is IEC 62304
class B because a hardware interlock is external can still owe Enhanced
documentation, because FDA ignores that interlock when picking the level.

🟢 FDA recognises IEC 62304 Ed. 1.1 2015-06 (and ANSI/AAMI IEC 62304:2006/A1:2016)
as consensus standard **13-79**, complete recognition, entered 14 January 2019.

## 3. FD&C Act 524B "cyber device"

🟢 Section 524B (21 U.S.C. 360n-2), in force 90 days after 29 December 2022
(i.e. 29 March 2023). A **cyber device** (c) includes software validated,
installed or authorised by the sponsor as or in a device, **has the ability to
connect to the internet**, and contains technological characteristics that
could be vulnerable to cybersecurity threats. A sponsor submitting a 510(k),
De Novo, PMA, PDP or HDE for one must (b):

1. submit a plan to monitor, identify and address postmarket vulnerabilities and
   exploits, including coordinated vulnerability disclosure;
2. design, develop and maintain processes giving reasonable assurance the device
   and related systems are cybersecure, with updates and patches on a reasonably
   justified regular cycle for known unacceptable vulnerabilities and as soon as
   possible out of cycle for critical ones;
3. provide a software bill of materials, including commercial, open-source and
   off-the-shelf components;
4. comply with other requirements FDA sets by regulation.

FDA may exempt devices or categories by Federal Register notice (d).

🟢 FDA's guidance *Cybersecurity in Medical Devices: Quality System Considerations
and Content of Premarket Submissions* was updated and announced on 27 June 2025,
adding a section on 524B cyber devices; it supersedes the September 2023 final.
🟢 Its Section VII.B reads "ability to connect to the internet" to include
connection "whether intentionally or unintentionally, through any means", with
an illustrative list: network, server or cloud connections; radio-frequency
(Wi-Fi, cellular, Bluetooth, BLE); magnetic inductive communications; and
hardware connectors capable of connecting to the internet (USB, ethernet,
serial port). A USB service port is enough. Set `internet_capable=yes` unless
you can show none of these exists.

## 4. EU context

- 🟡 MDR Annex I 17.2: software developed and manufactured according to the state
  of the art, taking into account development life cycle, risk management
  including information security, verification and validation. 17.4: minimum
  requirements on hardware, IT network characteristics and IT security measures.
  EN 62304:2006+A1:2015 is what notified bodies audit as the state of the art
  (BSI, notified-body webinar, 27 March 2025).
- 🟡 **Harmonisation: neither is cited.** EN 62304 and EN IEC 81001-5-1 are not
  cited in the Official Journal under the MDR as of 26 November 2026. Checked:
  the Commission's MDR harmonised-standards page lists Decision 2021/1182 and
  its amendments 2022/6, 2022/757, 2023/1410, 2024/815, 2024/2631, 2025/681,
  2025/2078, 2026/193, 2026/760, 2026/1231 and 2026/2479 (9 Nov 2026). The
  annexes of 2026/193 (entries 37-48) and 2026/760 (entries 49-51) were read in
  full and contain neither; 2026/1231 and 2026/2479 were checked through
  secondary summaries (mdlaw.eu), which name neither; a third-party tracker
  checked against the Commission's 17 June 2026 summary list says the same.
  This is 🟡, not 🟢, because the earlier annexes and the consolidated text were
  not read line by line. Claim no presumption of conformity from either
  standard; cite them as the state of the art under Annex I 17.2.
  🔴 Notified bodies may read this differently in practice: most audit
  EN 62304 conformity as if it were mandatory, and a deviation needs a
  documented equivalent, so "not harmonised" never means "optional".
- MDR device class (Rule 11, MDCG 2019-11) is a separate question:
  `mdr-745-specialist` owns it.
- Medical devices are excluded from the EU Cyber Resilience Act (Art 2(2));
  non-device companion apps and gateways are not. `cra-readiness` owns that line.

## 5. IEC 62304 Edition 2

🟡 Edition 2 is still in drafting. Changes in the 2025 committee draft include
two process rigour levels replacing classes A/B/C, explicit AI/ML lifecycle
content, a scope widened to health software, and cybersecurity referred to
IEC 81001-5-1. Secondary reports (QuickBird Medical, 10 September 2026) give an
IEC forecast publication date of 26 October 2028, slipped from April 2027. Plan
on Edition 1.1 (2006+A1:2015); do not build a QMS on a committee draft.

## Sources

1. IEC 62304:2006+AMD1:2015 (Ed. 1.1) table of contents and clause 1.4, ANSI webstore preview — https://webstore.ansi.org/preview-pages/IEC/preview_iec62304%7Bed1.1%7Den.pdf
2. Johner Institute, "Software safety classes IEC 62304" — https://blog.johner-institute.com/iec-62304-medical-software/safety-class-iec-62304/
3. SimQ, "IEC 62304 Software Safety Classes A, B and C" — https://simq.de/en/iec-62304-software-safety-classes/
4. FDA CDRH webinar deck, "Content of Premarket Submissions for Device Software Functions, Final Guidance", 20 July 2023 — https://fda.gov/media/170328/download
5. 21 U.S.C. 360n-2 (FD&C Act 524B) — https://www.law.cornell.edu/uscode/text/21/360n-2
6. Federal Register 90 FR (27 June 2025), notice of availability of the updated premarket cybersecurity guidance — https://www.govinfo.gov/content/pkg/FR-2025-06-27/html/2025-11669.htm; guidance text (issued 27 June 2025, Section VII.B) — https://www.hhs.gov/guidance/sites/default/files/hhs-guidance-documents/FDA/GUI00001825-final-PremarketCybersecurity-2025.pdf
7. FDA Recognized Consensus Standards database, IEC 62304 (13-79) — https://www.accessdata.fda.gov/scripts/cdrh/cfdocs/cfStandards/results.cfm?title=62304
8. European Commission, harmonised standards for medical devices (amendment list through 2026/2479) — https://single-market-economy.ec.europa.eu/single-market/goods/european-standards/harmonised-standards/medical-devices_en; Implementing Decisions (EU) 2026/193 (OJ L 30.1.2026) and 2026/760 (OJ L 7.4.2026), annexes read via the LNE/G-MED copies of the OJ PDFs; mdlaw.eu summaries of 2026/1231 (18 June 2026) and 2026/2479 (10 November 2026)
9. BSI, "Software under MDR: perspectives of a notified body", 27 March 2025 — https://bsigroup.com/siteassets/pdf/en/insights-and-media/media/webinars/bsi-md-software-under-mdr-perspectives-notified-body-270325-en-gb.pdf
10. QuickBird Medical, "IEC 62304 Edition 2 has been delayed", 10 September 2026 — https://quickbirdmedical.com/en/news/iec-62304-edition-2-august-2026/

## references/lifecycle_requirements_by_class.md (inlined)

# IEC 62304 lifecycle requirements by software safety class

IEC 62304:2006+A1:2015 (Edition 1.1) marks each requirement with the classes it
applies to, in the normative text after the requirement (clause 1.4) and in the
summary Table A.1. The standard is paywalled, so this table is reproduced from
two independent secondary sources that agree on every clause 5 marker (Al
Cohen, "IEC 62304 Items by Class"; SimQ class summary) and from the Johner
Institute's class table. 🟡 **Your licensed copy prevails.**
`lifecycle_gap_check.py --list --class X` prints the same table as ids.

Short titles below are this skill's labels, not quotations.

## Differs by class

| Subclause | Requirement | A | B | C |
|---|---|:-:|:-:|:-:|
| 5.1.4 | Development standards, methods and tools planning | | | ✓ |
| 5.1.5 | Integration and integration test planning | | ✓ | ✓ |
| 5.1.10-5.1.12 | Supporting items controlled; configuration item control before verification; identification and avoidance of common software defects | | ✓ | ✓ |
| 5.2.3 | Risk control measures in the software requirements | | ✓ | ✓ |
| 5.3.1-5.3.4, 5.3.6 | Architecture, interfaces, SOUP functional/performance and HW/SW requirements, architecture verification | | ✓ | ✓ |
| 5.3.5 | Segregation necessary for risk control | | | ✓ |
| 5.4.1 | Subdivide software into units | | ✓ | ✓ |
| 5.4.2-5.4.4 | Detailed design of units and interfaces; verify detailed design | | | ✓ |
| 5.5.2, 5.5.3, 5.5.5 | Unit verification process, acceptance criteria, unit verification | | ✓ | ✓ |
| 5.5.4 | Additional unit acceptance criteria | | | ✓ |
| 5.6.1-5.6.8 | Integration and integration testing | | ✓ | ✓ |
| 5.8.3, 5.8.5, 5.8.6 | Evaluate residual anomalies; document how the release was built; activities complete | | ✓ | ✓ |
| 7.1.1-7.1.4 | Software contributing to hazardous situations, causes, **SOUP anomaly lists** | | ✓ | ✓ |
| 7.2.1-7.2.2, 7.3.1, 7.3.3 | Risk control measures, their verification, traceability | | ✓ | ✓ |
| 7.4.2-7.4.3 | Impact of changes on existing risk controls | | ✓ | ✓ |

## Every class

4.1-4.4 (QMS, ISO 14971 risk management, classification, legacy software);
5.1.1-5.1.3, 5.1.6-5.1.9 (plan, kept current, verification, risk management,
documentation and configuration management planning); 5.2.1, 5.2.2, 5.2.4-5.2.6
(requirements); 5.5.1 (implement units); **5.7.1-5.7.5 (software system testing:
required for class A since A1)**; 5.8.1, 5.8.2, 5.8.4, 5.8.7, 5.8.8 (release);
all of clause 6 (maintenance); 7.4.1 (safety analysis of changes); all of clause
8 (configuration management, including **8.1.2 identify SOUP**); all of clause 9
(problem resolution, 9.1-9.8).

Clause 7.1.5 and 7.3.2 are not used in Edition 1.1.

## Readings that cost teams a finding

- **Class A still means a plan, requirements, system tests, release records,
  maintenance, configuration management and problem resolution.** What it drops
  is architecture, detailed design, unit verification and integration testing.
- **SOUP rigour is class-driven.** Identification (8.1.2) applies to every class;
  stated requirements (5.3.3, 5.3.4) and evaluation of the published anomaly
  list (7.1.3) apply from class B. See `soup_and_traceability.md`.
- **The plan can be agile.** 62304 prescribes activities and outputs, not a
  waterfall. FDA recognises AAMI TIR45:2023 (agile practices) as 13-143.
- **NA is not a status the class table allows.** Inside a class, a required
  activity is done or it is a gap; the gap check blocks NA except where the
  requirement is conditional (no legacy software, no SOUP, no segregation claim).

## Legacy software (clause 4.4, added by A1)

🟡 For software placed on the market before it was developed under 62304 and
still in use: 4.4.1 general, 4.4.2 risk management activities (feedback,
hazardous situations), 4.4.3 gap analysis against the clauses for its class,
4.4.4 gap closure activities (prioritised by risk), 4.4.5 rationale for
continued use. A legacy rationale is not a substitute for 62304 on new
features: changes to legacy software go through clauses 6-9.

IEC 81001-5-1 has the parallel concept for security, **transitional health
software** (normative Annex F): development assessment and gap closure,
rationale for use, post-release activities.

## Regulatory standing

- 🟢 FDA: recognised consensus standard 13-79 (IEC 62304 Ed. 1.1 2015-06), complete
  recognition. Basic documentation can rest on a 62304 declaration of conformity.
- 🟡 EU: notified bodies audit against EN 62304:2006+A1:2015 as state of the art
  under MDR Annex I 17.2. 🟡 Not cited in the OJ under the MDR through Decision 2026/2479 (Nov 2026), so no presumption of conformity; see
  `classification_and_documentation_levels.md` §4.

## Sources

1. IEC 62304 Ed. 1.1 preview (TOC, clause 1.4, Table A.1 title) — https://webstore.ansi.org/preview-pages/IEC/preview_iec62304%7Bed1.1%7Den.pdf
2. Al Cohen, "IEC 62304 Items by Class" — https://alcohen.com/iec-62304-checklist/
3. SimQ, "IEC 62304 Software Safety Classes A, B and C: Requirements per Class" — https://simq.de/en/iec-62304-software-safety-classes/
4. Johner Institute, "IEC 62304 software safety classes" (Table 2) — https://blog.johner-institute.com/iec-62304-medical-software/safety-class-iec-62304/
5. FDA Recognized Consensus Standards: 13-79 (IEC 62304), 13-143 (AAMI TIR45:2023) — https://www.accessdata.fda.gov/scripts/cdrh/cfdocs/cfStandards/results.cfm?title=62304
6. IEC FDIS 81001-5-1 public sample (Annex F heading) — https://cdn.standards.iteh.ai/samples/76097/404d057953ef4f20867c4dbbac1848f7/IEC-FDIS-81001-5-1.pdf
7. BSI notified-body webinar, 27 March 2025 — https://bsigroup.com/siteassets/pdf/en/insights-and-media/media/webinars/bsi-md-software-under-mdr-perspectives-notified-body-270325-en-gb.pdf

## references/secure_lifecycle_81001_5_1.md (inlined)

# IEC 81001-5-1: the security lifecycle on top of IEC 62304

IEC 81001-5-1:2021 (Edition 1.0, 2021-12) adds security activities to the
health software lifecycle. Its process requirements are derived from
IEC 62443-4-1 and its structure follows IEC 62304, so a 62304 QMS extends rather
than duplicates. Unlike 62304 it has **no safety classes**: every activity
applies to all health software, scoped by the manufacturer under 4.1.3
(identification of applicability).

Confidence legend as in `classification_and_documentation_levels.md`.
🟡 Clause headings below are from the public IEC **FDIS** sample; the published
2021 text may word a heading differently. Requirement content is summarised,
not quoted.

## Clause map

| Clause | Activities (ids used by `lifecycle_gap_check.py --security`) |
|---|---|
| 4.1 Quality management | S4.1.1 QMS · S4.1.2 responsibilities · S4.1.3 applicability · S4.1.4 security expertise · S4.1.5 third-party software items · S4.1.6 continuous improvement · S4.1.7 disclosing security-related issues · S4.1.8 periodic review of security defect management · S4.1.9 accompanying documentation review |
| 4.2 / 4.3 | S4.2 security risk management · S4.3 software item classification relating to risk transfer |
| 5 Development | S5.1.1-S5.1.3 lifecycle activities, development environment security, secure coding standards · S5.2.1-S5.2.3 security requirements, their review, risks of required software · S5.3.1-S5.3.3 defence-in-depth architecture, secure design practices, architecture review · S5.4.1-S5.4.4 secure design and interfaces, design verification · S5.5.1-S5.5.2 secure coding, implementation review · S5.6 integration testing · S5.7.1-S5.7.5 security requirements testing, threat mitigation testing, vulnerability testing, penetration testing, tester/developer conflicts of interest · S5.8.1-S5.8.7 resolve findings before release, release documentation, file integrity, private-key controls, security issues, activity completion, secure decommissioning guidelines |
| 6 Maintenance | S6.1.1 timely delivery of security updates · S6.2.1 monitoring public incident reports · S6.2.2 security update verification · S6.3.1-S6.3.3 update documentation, delivery and integrity |
| 7 Security risk management | S7.1.2 product security context · S7.2 vulnerabilities, threats, adverse impacts · S7.3 estimate and evaluate · S7.4 control · S7.5 monitor effectiveness of controls |
| 8 Configuration management | S8 |
| 9 Problem resolution | S9.2 receiving vulnerability notifications · S9.3 reviewing · S9.4 analysing · S9.5 addressing security-related issues |

Informative annexes: A (rationale, relationship to IEC 62443 and IEC 62304, risk
transfer), B (implementation guidance), C (threat modelling: attack-defence
trees, CAPEC/OWASP/SANS, CWSS, DREAD, OCTAVE, STRIDE, Trike, VAST), D (mapping to
IEC 62443-4-1:2018 practices), E (documents specified in 62443-4-1). Normative:
**F (transitional health software)**, G (object identifiers).

## Risk transfer: maintained, supported, required software (4.3, ISH1:2025)

🟢 Interpretation Sheet 1 (IEC 81001-5-1:2021/ISH1:2025, published
3 December 2025) clarifies 4.3. The three categories are **nested, not
exclusive**: SUPPORTED includes MAINTAINED, and REQUIRED includes SUPPORTED, so a
clause that names a category also covers the ones inside it.

| Category | What it means | Clauses ISH1 maps to it |
|---|---|---|
| **Maintained** | the manufacturer provides the security updates | 5.2.3, 6.3.1 (notify users), **6.3.2 delivery and 6.3.3 integrity of updates** |
| **Supported** | the operator controls selection and timing of updates (e.g. a database shared by several devices); the manufacturer still notifies | 5.2.3, 6.3.1 |
| **Required** | the manufacturer cannot obtain notifications or updates (e.g. end-of-support items) and must keep the product secure by other means | 5.2.3 |

Categories move over the life cycle, usually downwards (maintained to supported
or required, supported to required); each move triggers a re-evaluation of the
associated clauses. An organisation may use its own terms if its procedure maps
them to these. **Transitional** (Annex F) is an attribute of the whole product
developed before the standard existed, not a fourth item category.

`soup_register_check.py` asks for the category on every SOUP row because it
decides who ships the patch when 524B(b)(2) or a customer asks, and an item past
end of support has effectively become "required" whether or not the register
says so.

🟢 A revision of IEC 81001-5-1:2021 was approved as a new IEC project on
22 September 2025 (stage "new project approved"). Plan on Edition 1.0 + ISH1.

## How the pieces map

| Need | IEC 81001-5-1 | FD&C Act 524B | EU |
|---|---|---|---|
| Postmarket vulnerability monitoring and coordinated disclosure | S4.1.7, S6.2.1, S9.2-S9.5 | (b)(1) plan in the submission | MDR Annex I 17.2 state of the art; MDCG 2019-16 |
| Secure-by-design processes, patch cadence | S5.x, S6.1.1, S6.3.x | (b)(2) | MDR Annex I 17.2, 17.4, 18.8 |
| Component inventory | S4.1.5, S8 | (b)(3) SBOM incl. commercial, open-source, OTS | MDCG 2019-16 |
| Security testing | S5.7.1-S5.7.5 | FDA guidance section on testing (2025) | notified bodies ask for fuzz and penetration testing (BSI 2025) |

🟢 FDA recognises IEC 81001-5-1 Ed. 1.0 2021-12 as consensus standard **13-122**
(entered 19 December 2022) and ANSI/ISA 62443-4-1-2018 as 13-119.

🟢 MDCG 2019-16 rev. 1 (December 2019, revised July 2020) predates the standard.
Its Annex III lists the work under its **draft** designation, "ISO/IEC 80001-5-1
... Part 5-1: Activities in the product life-cycle", alongside EN 62304,
IEC 62443-4-1/-4-2 and IEC TR 60601-4-5, and notes that standards give a
presumption of conformity only once harmonised and cited in the OJ. Guides that
say MDCG 2019-16 "explicitly references EN IEC 81001-5-1" are paraphrasing.

## What the gap check enforces, and why

`lifecycle_gap_check.py --security` lets a manufacturer mark most S-activities
NA with a written justification (4.1.3 is the standard's own scoping clause).
It never accepts NA on security risk management (S4.2, S7.x), vulnerability
intake and handling (S9.2-S9.5), disclosure (S4.1.7), monitoring public
incident reports (S6.2.1), timely security updates (S6.1.1) or resolving
findings before release (S5.8.1). That is this skill's policy, not a clause:
524B(b)(1) requires the postmarket plan for any cyber device, and a connected
device without these activities has no answer to a notified body.

## Sources

1. IEC FDIS 81001-5-1 public sample (TOC, scope, relationship to 62304 and 62443-4-1) — https://cdn.standards.iteh.ai/samples/76097/404d057953ef4f20867c4dbbac1848f7/IEC-FDIS-81001-5-1.pdf
2. IEC 81001-5-1:2021 + ISH1:2025 preview (interpretation sheet on 4.3) — https://www.en-standard.eu/publicdoc/iec_previews/1151833.pdf; ISH1 catalogue entry — https://standards.iteh.ai/catalog/standards/iec/29a26217-1c68-4c2a-bc8a-7c2e0bae69f8/iec-81001-5-1-2021-ish1-2025; revision project — https://standards.iteh.ai/catalog/standards/iso/20a7a3c0-589b-41ff-bc3a-f7892fc35973/iec-awi-81001-5-1
3. FDA Recognized Consensus Standards (13-122 IEC 81001-5-1; 13-119 ANSI/ISA 62443-4-1) — https://www.accessdata.fda.gov/scripts/cdrh/cfdocs/cfStandards/results.cfm?title=524B
4. 21 U.S.C. 360n-2 (FD&C Act 524B) — https://www.law.cornell.edu/uscode/text/21/360n-2
5. MDCG 2019-16 rev. 1, Guidance on Cybersecurity for medical devices (Annex III) — https://health.ec.europa.eu/document/download/b23b362f-8a56-434c-922a-5b3ca4d0a7a1_en
6. FDA, Cybersecurity in Medical Devices (issued 27 June 2025) — https://www.hhs.gov/guidance/sites/default/files/hhs-guidance-documents/FDA/GUI00001825-final-PremarketCybersecurity-2025.pdf
7. BSI notified-body webinar, 27 March 2025 — https://bsigroup.com/siteassets/pdf/en/insights-and-media/media/webinars/bsi-md-software-under-mdr-perspectives-notified-body-270325-en-gb.pdf

## references/soup_and_traceability.md (inlined)

# SOUP, SBOM and traceability: where software files fail review

Notified bodies and FDA reviewers open the same three things first: the safety
classification rationale, the trace matrix, and the SOUP list. This reference
covers the last two. Confidence legend as in
`classification_and_documentation_levels.md`.

## SOUP under IEC 62304

🟡 SOUP (software of unknown provenance) is a software item that is already
developed and generally available and was not developed for the medical device,
or was previously developed without adequate records of its development
process. Open-source libraries, operating systems, runtimes, commercial SDKs and
your own pre-62304 code all qualify.

| Obligation | Clause | Classes | Register column checked |
|---|---|---|---|
| Identify each SOUP item: title, manufacturer, unique designator | 8.1.2 | A, B, C | `name`, `supplier`, `version` (exact, never "latest") |
| Functional and performance requirements the item must meet for its use | 5.3.3 | B, C | `functional_requirements` |
| System hardware and software the item needs to work | 5.3.4 | B, C | `hw_sw_requirements` |
| Evaluate the published anomaly list for anomalies that could cause a hazardous situation | 7.1.3 | B, C | `anomaly_list_source`, `anomaly_review_date` |
| Include SOUP in software risk analysis and in change impact analysis | 7.1, 7.4 | B, C | (risk file) |

🟢 BSI (notified body, March 2025) reminds manufacturers that patches often sit in
SOUP (operating system, libraries) and that known anomalies must be documented.

**What "evaluated" has to show.** A date alone is weak. Keep, per release, the
list version or URL you read, the anomalies relevant to the functions you use,
and the decision for each (not reachable, mitigated by X, accepted with rationale).
The review-age window in `soup_register_check.py` (default 180 days) is policy,
not a clause: pick one in your SOP and justify it against your release cadence.

## SOUP is also your cybersecurity inventory

| Need | Source | Register column |
|---|---|---|
| SBOM including commercial, open-source and off-the-shelf components | 🟢 FD&C Act 524B(b)(3) | `purl`, SBOM cross-check |
| Plan to monitor and address postmarket vulnerabilities | 🟢 524B(b)(1) | `vuln_monitoring` |
| Third-party items managed, risk-transfer category declared | 🟡 IEC 81001-5-1 4.1.5, 4.3 (+ISH1:2025) | `support_category` |
| End-of-support known and planned | FDA 2025 guidance (support and end-of-support information); 81001-5-1 6.x | `end_of_support`, `eos_plan` |

Keep **one** register and generate the SBOM from the build, then diff the two:
`soup_register_check.py --sbom` reports components that are in the build but
were never assessed (NOT_IN_REGISTER) and register entries that no longer ship
(NOT_IN_SBOM). Two hand-maintained lists drift within a release.

An item past its end of support is effectively "required" software in
81001-5-1 terms (no upstream updates) whatever the register says; the check
flags it (CATEGORY_STALE) and blocks it outright when no plan is recorded.

## Traceability

🟡 What IEC 62304 asks to be traceable (A1): system requirements to software
requirements (5.2.1), software requirements to software system tests (5.7.1,
every class), and for class B and C, hazardous situations and software causes
to the risk control measures implemented in software and to their verification
(7.3.1, 7.3.3). At release, verification must be complete (5.8.1) and known
residual anomalies documented (5.8.2), and for B and C evaluated for safety
(5.8.3).

🟢 What reviewers do with it (BSI, March 2025): ask for trace matrices from
software requirements to test cases, expect risk mitigations to trace to
requirements and requirements to V&V tests, and **read raw data**: datasheets for
manual tests, execution logs for automated ones, acceptance criteria stated in
plain language.

`trace_matrix_check.py` enforces the link structure and the release state:

- every requirement has a parent system requirement and at least one test;
- with `--release`, no test may be failed or unrun without an anomaly id;
- for class B/C, every risk control traces to a hazard and has a passing test.

It cannot tell whether a linked test actually exercises the requirement. That
is the reviewer's job, and the most common way a green matrix still fails audit.

## FDA submission view

🟢 Both documentation levels require the SRS, architecture diagram, risk
management file, version history and the list of unresolved anomalies; Enhanced
adds the SDS with traceability to the SRS and the unit and integration test
protocols and reports (FDA webinar deck, July 2023). Unresolved anomalies in
the submission come straight from the RESIDUAL_ANOMALY rows.

## Sources

1. IEC 62304 Ed. 1.1 preview (definitions and clause list) — https://webstore.ansi.org/preview-pages/IEC/preview_iec62304%7Bed1.1%7Den.pdf
2. Al Cohen, "IEC 62304 Items by Class" (5.3.3, 5.3.4, 7.1.3 class markers) — https://alcohen.com/iec-62304-checklist/
3. SimQ, IEC 62304 class summary (SOUP identification in every class; requirements and anomaly evaluation from B) — https://simq.de/en/iec-62304-software-safety-classes/
4. BSI notified-body webinar, 27 March 2025 — https://bsigroup.com/siteassets/pdf/en/insights-and-media/media/webinars/bsi-md-software-under-mdr-perspectives-notified-body-270325-en-gb.pdf
5. 21 U.S.C. 360n-2 (FD&C Act 524B) — https://www.law.cornell.edu/uscode/text/21/360n-2
6. IEC 81001-5-1:2021/ISH1:2025 preview — https://www.en-standard.eu/publicdoc/iec_previews/1151833.pdf
7. FDA CDRH webinar deck, device software functions guidance, 20 July 2023 — https://fda.gov/media/170328/download
8. FDA, Cybersecurity in Medical Devices (27 June 2025) — https://www.hhs.gov/guidance/sites/default/files/hhs-guidance-documents/FDA/GUI00001825-final-PremarketCybersecurity-2025.pdf

## assets/lifecycle_assessment.example.csv (inlined)

```csv
id,status,evidence,justification,owner
4.1,MET,DHF/4.1,,
4.2,MET,DHF/4.2,,
4.3,MET,DHF/4.3,,
4.4,NA,,no legacy software: all items developed under this plan,
5.1.1,MET,DHF/5.1.1,,
5.1.2,MET,DHF/5.1.2,,
5.1.3,MET,DHF/5.1.3,,
5.1.5,MET,DHF/5.1.5,,
5.1.6,MET,DHF/5.1.6,,
5.1.7,MET,DHF/5.1.7,,
5.1.8,MET,DHF/5.1.8,,
5.1.9,MET,DHF/5.1.9,,
5.1.10,MET,DHF/5.1.10,,
5.1.11,MET,DHF/5.1.11,,
5.1.12,MET,DHF/5.1.12,,
5.2.1,MET,DHF/5.2.1,,
5.2.2,MET,DHF/5.2.2,,
5.2.3,MET,DHF/5.2.3,,
5.2.4,MET,DHF/5.2.4,,
5.2.5,MET,DHF/5.2.5,,
5.2.6,MET,DHF/5.2.6,,
5.3.1,MET,DHF/5.3.1,,
5.3.2,MET,DHF/5.3.2,,
5.3.3,MET,DHF/5.3.3,,
5.3.4,MET,DHF/5.3.4,,
5.3.6,MET,DHF/5.3.6,,
5.4.1,MET,DHF/5.4.1,,
5.5.1,MET,DHF/5.5.1,,
5.5.2,MET,DHF/5.5.2,,
5.5.3,MET,DHF/5.5.3,,
5.5.5,MET,DHF/5.5.5,,
5.6.1,MET,DHF/5.6.1,,
5.6.2,MET,DHF/5.6.2,,
5.6.3,PARTIAL,ITP-002 draft,,
5.6.4,MET,DHF/5.6.4,,
5.6.5,MET,DHF/5.6.5,,
5.6.6,MET,DHF/5.6.6,,
5.6.7,MET,DHF/5.6.7,,
5.6.8,MET,DHF/5.6.8,,
5.7.1,MET,DHF/5.7.1,,
5.7.2,MET,DHF/5.7.2,,
5.7.3,MET,DHF/5.7.3,,
5.7.4,MET,DHF/5.7.4,,
5.7.5,MET,DHF/5.7.5,,
5.8.1,MET,DHF/5.8.1,,
5.8.2,MET,DHF/5.8.2,,
5.8.3,MET,DHF/5.8.3,,
5.8.4,MET,DHF/5.8.4,,
5.8.5,MET,DHF/5.8.5,,
5.8.6,MET,DHF/5.8.6,,
5.8.7,MET,DHF/5.8.7,,
5.8.8,MET,DHF/5.8.8,,
6.1,MET,DHF/6.1,,
6.2.1,MET,DHF/6.2.1,,
6.2.2,MET,DHF/6.2.2,,
6.2.3,MET,DHF/6.2.3,,
6.2.4,MET,DHF/6.2.4,,
6.2.5,MET,DHF/6.2.5,,
6.3.1,MET,DHF/6.3.1,,
6.3.2,MET,DHF/6.3.2,,
7.1.1,MET,DHF/7.1.1,,
7.1.2,MET,DHF/7.1.2,,
7.1.3,NOT_MET,,,
7.1.4,MET,DHF/7.1.4,,
7.2.1,MET,DHF/7.2.1,,
7.2.2,MET,DHF/7.2.2,,
7.3.1,MET,DHF/7.3.1,,
7.3.3,MET,DHF/7.3.3,,
7.4.1,MET,DHF/7.4.1,,
7.4.2,MET,DHF/7.4.2,,
7.4.3,MET,DHF/7.4.3,,
8.1.1,MET,DHF/8.1.1,,
8.1.2,MET,DHF/8.1.2,,
8.1.3,MET,DHF/8.1.3,,
8.2.1,MET,DHF/8.2.1,,
8.2.2,MET,DHF/8.2.2,,
8.2.3,MET,DHF/8.2.3,,
8.2.4,MET,DHF/8.2.4,,
8.3,MET,DHF/8.3,,
9.1,MET,DHF/9.1,,
9.2,MET,DHF/9.2,,
9.3,MET,DHF/9.3,,
9.4,MET,DHF/9.4,,
9.5,MET,DHF/9.5,,
9.6,MET,DHF/9.6,,
9.7,MET,DHF/9.7,,
9.8,MET,DHF/9.8,,
S4.1.1,MET,DHF/S4.1.1,,
S4.1.2,MET,DHF/S4.1.2,,
S4.1.3,MET,DHF/S4.1.3,,
S4.1.4,MET,DHF/S4.1.4,,
S4.1.5,MET,DHF/S4.1.5,,
S4.1.6,MET,DHF/S4.1.6,,
S4.1.7,MET,DHF/S4.1.7,,
S4.1.8,MET,DHF/S4.1.8,,
S4.1.9,MET,DHF/S4.1.9,,
S4.2,MET,DHF/S4.2,,
S4.3,MET,DHF/S4.3,,
S5.1.1,MET,DHF/S5.1.1,,
S5.1.2,MET,DHF/S5.1.2,,
S5.1.3,MET,DHF/S5.1.3,,
S5.2.1,MET,DHF/S5.2.1,,
S5.2.2,MET,DHF/S5.2.2,,
S5.2.3,MET,DHF/S5.2.3,,
S5.3.1,MET,DHF/S5.3.1,,
S5.3.2,MET,DHF/S5.3.2,,
S5.3.3,MET,DHF/S5.3.3,,
S5.4.1,MET,DHF/S5.4.1,,
S5.4.2,MET,DHF/S5.4.2,,
S5.4.3,MET,DHF/S5.4.3,,
S5.4.4,MET,DHF/S5.4.4,,
S5.5.1,MET,DHF/S5.5.1,,
S5.5.2,MET,DHF/S5.5.2,,
S5.6,MET,DHF/S5.6,,
S5.7.1,MET,DHF/S5.7.1,,
S5.7.2,MET,DHF/S5.7.2,,
S5.7.3,MET,DHF/S5.7.3,,
S5.7.4,NA,,no network attack surface,
S5.7.5,MET,DHF/S5.7.5,,
S5.8.1,MET,DHF/S5.8.1,,
S5.8.2,MET,DHF/S5.8.2,,
S5.8.3,MET,DHF/S5.8.3,,
S5.8.4,MET,DHF/S5.8.4,,
S5.8.5,MET,DHF/S5.8.5,,
S5.8.6,MET,DHF/S5.8.6,,
S5.8.7,MET,DHF/S5.8.7,,
S6.1.1,MET,DHF/S6.1.1,,
S6.2.1,MET,DHF/S6.2.1,,
S6.2.2,MET,DHF/S6.2.2,,
S6.3.1,MET,DHF/S6.3.1,,
S6.3.2,MET,DHF/S6.3.2,,
S6.3.3,MET,DHF/S6.3.3,,
S7.1.2,MET,DHF/S7.1.2,,
S7.2,MET,DHF/S7.2,,
S7.3,MET,DHF/S7.3,,
S7.4,MET,DHF/S7.4,,
S7.5,MET,DHF/S7.5,,
S8,MET,DHF/S8,,
S9.2,MET,DHF/S9.2,,
S9.3,MET,,,
S9.4,MET,DHF/S9.4,,
S9.5,MET,DHF/S9.5,,
```

## assets/sbom.example.cdx.json (inlined)

```json
{
  "bomFormat": "CycloneDX",
  "specVersion": "1.5",
  "components": [
    {
      "name": "openssl",
      "version": "3.0.13"
    },
    {
      "name": "sqlite",
      "version": "3.45.1"
    },
    {
      "name": "zlib",
      "version": "1.3.1"
    },
    {
      "name": "libcurl",
      "version": "8.5.0"
    }
  ]
}
```

## assets/software_inventory.example.csv (inlined)

```csv
id,parent,contributes_to_hazard,external_control,external_control_verified,acceptable_after_external,severity,segregation_rationale,claimed_class,probable_serious_harm_before_controls,device_class_us,combination_product,internet_capable,software_by_sponsor
INF-SYS,,yes,hardware pressure-limit valve,yes,no,serious,,B,yes,II,no,yes,yes
INF-UI,INF-SYS,yes,,,,serious,,B,,,,,
INF-DOSE,INF-SYS,yes,,,,serious,,C,,,,,
INF-LOG,INF-SYS,no,,,,none,runs as separate process on a separate core; read-only queue from INF-DOSE,A,,,,,
VIEW-SYS,,yes,clinician confirms every value against the source image,no,yes,non-serious,,A,no,II,no,yes,yes
```

## assets/soup_register.example.csv (inlined)

```csv
id,name,version,supplier,used_in_class,functional_requirements,hw_sw_requirements,anomaly_list_source,anomaly_review_date,support_category,end_of_support,eos_plan,vuln_monitoring,purl
S1,openssl,3.0.13,OpenSSL Project,C,TLS 1.2+ for device-cloud link; handshake < 500 ms,Linux 5.x; 4 MB RAM,https://openssl-library.org/news/vulnerabilities/,2026-10-02,maintained,2026-09-07,,yes,pkg:generic/openssl@3.0.13
S2,sqlite,3.45.1,SQLite,C,,,https://www.sqlite.org/cves.html,2025-11-20,maintained,,,yes,pkg:generic/sqlite@3.45.1
S3,qt-base,latest,The Qt Company,B,render UI at 30 fps,ARM Cortex-A53; GPU ES 2.0,https://bugreports.qt.io,,supported,2027-03-31,,no,
S4,zlib,1.3.1,zlib,A,,,,,maintained,,,yes,pkg:generic/zlib@1.3.1
```

## assets/trace_matrix.example.csv (inlined)

```csv
req_id,system_req,is_risk_control,hazard_ids,tests,results,anomaly_ids
SWR-001,SYS-010,no,,TC-001;TC-002,pass;pass,
SWR-002,SYS-011,yes,HAZ-03,TC-003,pass,
SWR-003,SYS-011,yes,,TC-004,fail,
SWR-004,,no,,TC-005,pass,
SWR-005,SYS-012,no,,,,
SWR-006,SYS-013,no,,TC-006,fail,PR-117
SWR-007,SYS-014,yes,HAZ-07,TC-007,not_run,
```

## scripts/lifecycle_gap_check.py (inlined — save as lifecycle_gap_check.py to run)

```python
#!/usr/bin/env python3
"""Gap-check a medical device software lifecycle against IEC 62304 (by safety class) and IEC 81001-5-1.

Give the software safety class and an assessment CSV with one row per
requirement. The script works out which IEC 62304:2006+A1:2015 subclauses the
class requires, optionally adds the IEC 81001-5-1:2021 security activities,
refuses an assessment that skips a required id, and says what blocks a
release or a submission.

Requirement ids
  62304 subclauses, e.g. 5.1.1, 5.3.5, 9.8     (--list --class C prints those required for C)
  81001-5-1 activities prefixed S, e.g. S5.7.4  (added with --security)

Class applicability follows the class markers of IEC 62304:2006+A1:2015 as
reproduced by two independent secondary sources (Al Cohen's "IEC 62304 Items
by Class"; SimQ's class summary); the markers in your licensed copy prevail.
81001-5-1 headings are taken from the public IEC FDIS 81001-5-1 sample and
apply to all health software regardless of 62304 class.

Findings
  NOT_MET_REQUIRED     a required requirement NOT_MET                                   BLOCKER
  NA_NOT_ALLOWED       NA on a requirement that cannot be scoped out                     BLOCKER
  PARTIAL              partly met                                                       HIGH
  MET_NO_EVIDENCE      MET with no evidence reference                                    HIGH
  NA_NO_REASON         NA without a written justification                                HIGH
  LEGACY_NOT_ASSESSED  4.4 marked NA while the release note says legacy software is used  HIGH
  EXTRA_ROWS           ids that the class does not require (ignored, listed)             INFO

CSV columns: id, status (MET | PARTIAL | NOT_MET | NA), evidence, justification, owner

Deterministic, stdlib only, no network. It checks completeness and internal
consistency; whether the evidence is adequate is for the manufacturer's
reviewers and the notified body or FDA.

Exit codes:
    0  READY
    2  GAPS
    3  invalid input (unknown id, missing required ids, bad status)
    4  BLOCKED
"""

import argparse
import csv
import io
import json
import sys

ABC, BC, C = "ABC", "BC", "C"

# (id, title, classes, na_allowed)
R62304 = [
    ("4.1", "Quality management system", ABC, False),
    ("4.2", "Risk management (ISO 14971)", ABC, False),
    ("4.3", "Software safety classification", ABC, False),
    ("4.4", "Legacy software (NA only if no legacy software is used)", ABC, True),
    ("5.1.1", "Software development plan", ABC, False),
    ("5.1.2", "Keep software development plan updated", ABC, False),
    ("5.1.3", "Software development plan reference to system design and development", ABC, False),
    ("5.1.4", "Software development standards, methods and tools planning", C, False),
    ("5.1.5", "Software integration and integration testing planning", BC, False),
    ("5.1.6", "Software verification planning", ABC, False),
    ("5.1.7", "Software risk management planning", ABC, False),
    ("5.1.8", "Documentation planning", ABC, False),
    ("5.1.9", "Software configuration management planning", ABC, False),
    ("5.1.10", "Supporting items to be controlled", BC, False),
    ("5.1.11", "Software configuration item control before verification", BC, False),
    ("5.1.12", "Identification and avoidance of common software defects", BC, False),
    ("5.2.1", "Define and document software requirements from system requirements", ABC, False),
    ("5.2.2", "Software requirements content", ABC, False),
    ("5.2.3", "Include risk control measures in software requirements", BC, False),
    ("5.2.4", "Re-evaluate medical device risk analysis", ABC, False),
    ("5.2.5", "Update requirements", ABC, False),
    ("5.2.6", "Verify software requirements", ABC, False),
    ("5.3.1", "Transform software requirements into an architecture", BC, False),
    ("5.3.2", "Develop an architecture for the interfaces of software items", BC, False),
    ("5.3.3", "Specify functional and performance requirements of SOUP items", BC, True),
    ("5.3.4", "Specify system hardware and software required by SOUP items", BC, True),
    ("5.3.5", "Identify segregation necessary for risk control", C, True),
    ("5.3.6", "Verify software architecture", BC, False),
    ("5.4.1", "Subdivide software into software units", BC, False),
    ("5.4.2", "Develop detailed design for each software unit", C, False),
    ("5.4.3", "Develop detailed design for interfaces", C, False),
    ("5.4.4", "Verify detailed design", C, False),
    ("5.5.1", "Implement each software unit", ABC, False),
    ("5.5.2", "Establish software unit verification process", BC, False),
    ("5.5.3", "Software unit acceptance criteria", BC, False),
    ("5.5.4", "Additional software unit acceptance criteria", C, False),
    ("5.5.5", "Software unit verification", BC, False),
    ("5.6.1", "Integrate software units", BC, False),
    ("5.6.2", "Verify software integration", BC, False),
    ("5.6.3", "Software integration testing", BC, False),
    ("5.6.4", "Software integration testing content", BC, False),
    ("5.6.5", "Evaluate software integration test procedures", BC, False),
    ("5.6.6", "Conduct regression tests", BC, False),
    ("5.6.7", "Integration test record contents", BC, False),
    ("5.6.8", "Use software problem resolution process", BC, False),
    ("5.7.1", "Establish tests for software requirements", ABC, False),
    ("5.7.2", "Use software problem resolution process", ABC, False),
    ("5.7.3", "Retest after changes", ABC, False),
    ("5.7.4", "Evaluate software system testing", ABC, False),
    ("5.7.5", "Software system test record contents", ABC, False),
    ("5.8.1", "Ensure software verification is complete", ABC, False),
    ("5.8.2", "Document known residual anomalies", ABC, False),
    ("5.8.3", "Evaluate known residual anomalies", BC, False),
    ("5.8.4", "Document released versions", ABC, False),
    ("5.8.5", "Document how released software was created", BC, False),
    ("5.8.6", "Ensure activities and tasks are complete", BC, False),
    ("5.8.7", "Archive software", ABC, False),
    ("5.8.8", "Assure reliable delivery of released software", ABC, False),
    ("6.1", "Establish software maintenance plan", ABC, False),
    ("6.2.1", "Document and evaluate feedback (incl. effect of problem reports on safety)", ABC, False),
    ("6.2.2", "Use software problem resolution process", ABC, False),
    ("6.2.3", "Analyse change requests", ABC, False),
    ("6.2.4", "Change request approval", ABC, False),
    ("6.2.5", "Communicate to users and regulators", ABC, False),
    ("6.3.1", "Use established process to implement modification", ABC, False),
    ("6.3.2", "Re-release modified software system", ABC, False),
    ("7.1.1", "Identify software items that could contribute to a hazardous situation", BC, False),
    ("7.1.2", "Identify potential causes of contribution to a hazardous situation", BC, False),
    ("7.1.3", "Evaluate published SOUP anomaly lists", BC, True),
    ("7.1.4", "Document potential causes", BC, False),
    ("7.2.1", "Define risk control measures", BC, False),
    ("7.2.2", "Risk control measures implemented in software", BC, False),
    ("7.3.1", "Verify risk control measures", BC, False),
    ("7.3.3", "Document traceability", BC, False),
    ("7.4.1", "Analyse changes to medical device software with respect to safety", ABC, False),
    ("7.4.2", "Analyse impact of software changes on existing risk control measures", BC, False),
    ("7.4.3", "Perform risk management activities based on analyses", BC, False),
    ("8.1.1", "Establish means to identify configuration items", ABC, False),
    ("8.1.2", "Identify SOUP", ABC, True),
    ("8.1.3", "Identify system configuration documentation", ABC, False),
    ("8.2.1", "Approve change requests", ABC, False),
    ("8.2.2", "Implement changes", ABC, False),
    ("8.2.3", "Verify changes", ABC, False),
    ("8.2.4", "Provide means for traceability of change", ABC, False),
    ("8.3", "Configuration status accounting", ABC, False),
    ("9.1", "Prepare problem reports", ABC, False),
    ("9.2", "Investigate the problem", ABC, False),
    ("9.3", "Advise relevant parties", ABC, False),
    ("9.4", "Use change control process", ABC, False),
    ("9.5", "Maintain records", ABC, False),
    ("9.6", "Analyse problems for trends", ABC, False),
    ("9.7", "Verify software problem resolution", ABC, False),
    ("9.8", "Test documentation contents", ABC, False),
]

# IEC 81001-5-1:2021 activities (headings from the IEC FDIS public sample). Applies to all health software.
# na_allowed is this skill's policy, not a clause of the standard: 4.1.3 lets the manufacturer scope
# activities with a justification, but security risk management, vulnerability intake/handling and
# monitoring are never scoped out here, because FD&C Act 524B(b)(1) and MDCG 2019-16 expect them for any
# connected device.
R81001 = [
    ("S4.1.1", "Quality management system covers security activities", True),
    ("S4.1.2", "Identification of responsibilities", True),
    ("S4.1.3", "Identification of applicability (which activities apply to this product)", False),
    ("S4.1.4", "Security expertise of the people doing the activities", True),
    ("S4.1.5", "Software items from third-party suppliers", True),
    ("S4.1.6", "Continuous improvement", True),
    ("S4.1.7", "Disclosing security-related issues", False),
    ("S4.1.8", "Periodic review of security defect management", False),
    ("S4.1.9", "Accompanying documentation review", True),
    ("S4.2", "Security risk management", False),
    ("S4.3", "Software item classification relating to risk transfer (maintained / supported / required)", False),
    ("S5.1.1", "Activities in the life cycle process", True),
    ("S5.1.2", "Development environment security", True),
    ("S5.1.3", "Secure coding standards (planning)", True),
    ("S5.2.1", "Health software security requirements", False),
    ("S5.2.2", "Security requirements review", True),
    ("S5.2.3", "Security risks for required software", True),
    ("S5.3.1", "Defense-in-depth architecture/design", True),
    ("S5.3.2", "Secure design best practices", True),
    ("S5.3.3", "Security architectural design review", True),
    ("S5.4.1", "Software design best practices", True),
    ("S5.4.2", "Secure design", True),
    ("S5.4.3", "Secure health software interfaces", True),
    ("S5.4.4", "Detailed design verification for security", True),
    ("S5.5.1", "Secure coding standards (applied)", True),
    ("S5.5.2", "Security implementation review", True),
    ("S5.6", "Software integration testing", True),
    ("S5.7.1", "Security requirements testing", True),
    ("S5.7.2", "Threat mitigation testing", True),
    ("S5.7.3", "Vulnerability testing", True),
    ("S5.7.4", "Penetration testing", True),
    ("S5.7.5", "Managing conflicts of interest between testers and developers", True),
    ("S5.8.1", "Resolve findings prior to release", False),
    ("S5.8.2", "Release documentation", True),
    ("S5.8.3", "File integrity", True),
    ("S5.8.4", "Controls for private keys", True),
    ("S5.8.5", "Assessing and addressing security-related issues", True),
    ("S5.8.6", "Activity completion", True),
    ("S5.8.7", "Secure decommissioning guidelines for health software", True),
    ("S6.1.1", "Timely delivery of security updates", False),
    ("S6.2.1", "Monitoring public incident reports", False),
    ("S6.2.2", "Security update verification", True),
    ("S6.3.1", "Supported software security update documentation", True),
    ("S6.3.2", "Maintained software security update delivery", True),
    ("S6.3.3", "Maintained software security update integrity", True),
    ("S7.1.2", "Product security context", False),
    ("S7.2", "Identification of vulnerabilities, threats and associated adverse impacts", False),
    ("S7.3", "Estimation and evaluation of security risk", False),
    ("S7.4", "Controlling security risks", False),
    ("S7.5", "Monitoring the effectiveness of risk controls", False),
    ("S8", "Software configuration management (security)", True),
    ("S9.2", "Receiving notifications about vulnerabilities", False),
    ("S9.3", "Reviewing vulnerabilities", False),
    ("S9.4", "Analysing vulnerabilities", False),
    ("S9.5", "Addressing security-related issues", False),
]

STATUSES = {"MET", "PARTIAL", "NOT_MET", "NA"}
SEV = {"BLOCKER": 4, "HIGH": 2, "INFO": 0}


def catalogue(cls, security):
    reqs = [(i, t, f"IEC 62304 {i}", na) for i, t, classes, na in R62304 if cls in classes]
    if security:
        reqs += [(i, t, f"IEC 81001-5-1 {i[1:]}", na) for i, t, na in R81001]
    return reqs


SAMPLE_CLASS = "B"


def sample_text():
    rows = ["id,status,evidence,justification,owner"]
    for rid, _t, _r, _na in catalogue(SAMPLE_CLASS, True):
        status, ev, just = "MET", f"DHF/{rid}", ""
        if rid == "4.4":
            status, ev, just = "NA", "", "no legacy software: all items developed under this plan"
        elif rid == "5.6.3":
            status, ev = "PARTIAL", "ITP-002 draft"
        elif rid == "7.1.3":
            status, ev = "NOT_MET", ""
        elif rid == "S5.7.4":
            status, ev, just = "NA", "", "no network attack surface"
        elif rid == "S9.3":
            status, ev = "MET", ""
        rows.append(f"{rid},{status},{ev},{just},")
    return "\n".join(rows) + "\n"


def run(text, cls, security, legacy_used):
    reqs = catalogue(cls, security)
    known = {r[0]: r for r in reqs}
    all_ids = {i for i, *_ in R62304} | {i for i, *_ in R81001}
    rows = list(csv.DictReader(io.StringIO(text)))
    if not rows:
        raise ValueError("no rows")
    for col in ("id", "status"):
        if col not in rows[0]:
            raise ValueError(f"missing column {col}")
    got, extra = {}, []
    for n, r in enumerate(rows, 2):
        rid = (r.get("id") or "").strip()
        st = (r.get("status") or "").strip().upper()
        if rid not in all_ids:
            raise ValueError(f"line {n}: unknown id {rid!r} (run --list)")
        if st not in STATUSES:
            raise ValueError(f"line {n}: status must be one of {sorted(STATUSES)}")
        if rid in got:
            raise ValueError(f"line {n}: duplicate id {rid}")
        if rid not in known:
            extra.append(rid)
            continue
        got[rid] = {"status": st, "evidence": (r.get("evidence") or "").strip(),
                    "justification": (r.get("justification") or "").strip(), "owner": (r.get("owner") or "").strip()}
    missing = [i for i in known if i not in got]
    if missing:
        raise ValueError(f"unassessed is not MET; {len(missing)} required ids missing for class {cls}: {', '.join(missing[:15])}"
                         + (" ..." if len(missing) > 15 else ""))
    findings = []
    for rid, (i, title, ref, na_ok) in known.items():
        g = got[rid]
        st = g["status"]
        if st == "NOT_MET":
            findings.append(("BLOCKER", "NOT_MET_REQUIRED", rid, f"{ref} {title}"))
        elif st == "NA":
            if not na_ok:
                findings.append(("BLOCKER", "NA_NOT_ALLOWED", rid, f"{ref} {title} cannot be scoped out for class {cls}"))
            elif not g["justification"]:
                findings.append(("HIGH", "NA_NO_REASON", rid, f"{ref} NA needs a written justification"))
            if rid == "4.4" and legacy_used:
                findings.append(("HIGH", "LEGACY_NOT_ASSESSED", rid, "legacy software declared but 4.4 gap analysis marked NA"))
        elif st == "PARTIAL":
            findings.append(("HIGH", "PARTIAL", rid, f"{ref} {title}"))
        elif st == "MET" and not g["evidence"]:
            findings.append(("HIGH", "MET_NO_EVIDENCE", rid, f"{ref} MET with no evidence reference"))
    if extra:
        findings.append(("INFO", "EXTRA_ROWS", ",".join(extra), f"not required for class {cls}; ignored"))
    worst = max([SEV[f[0]] for f in findings] or [0])
    verdict = {4: "BLOCKED", 2: "GAPS", 0: "READY"}[worst]
    order = {"BLOCKER": 0, "HIGH": 1, "INFO": 2}
    findings.sort(key=lambda f: order[f[0]])
    counts = {s: sum(1 for g in got.values() if g["status"] == s) for s in STATUSES}
    return {
        "verdict": verdict, "software_safety_class": cls, "security_81001_5_1": security,
        "required": len(known), "status_counts": counts,
        "findings": [{"severity": s, "code": c, "id": i, "detail": d} for s, c, i, d in findings],
        "note": "Class markers per IEC 62304:2006+A1:2015 via secondary sources; your licensed copy prevails. "
                "Evidence adequacy is for your reviewers and the notified body or FDA.",
    }


def render(out):
    lines = [f"IEC 62304 class {out['software_safety_class']}"
             + (" + IEC 81001-5-1" if out["security_81001_5_1"] else "")
             + f" lifecycle gap check: {out['verdict']}",
             f"{out['required']} required ids; " + ", ".join(f"{k} {v}" for k, v in sorted(out["status_counts"].items())), ""]
    for f in out["findings"]:
        lines.append(f"[{f['severity']}] {f['code']} {f['id']}: {f['detail']}")
    lines += ["", out["note"]]
    return "\n".join(lines)


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__.split("\n\n")[0],
                                formatter_class=argparse.RawDescriptionHelpFormatter,
                                epilog="Exit codes: 0 ready, 2 gaps, 3 invalid input, 4 blocked.")
    p.add_argument("--assessment", help="assessment CSV: id,status,evidence,justification,owner")
    p.add_argument("--class", dest="cls", choices=["A", "B", "C"], help="IEC 62304 software safety class")
    p.add_argument("--security", action="store_true", help="add the IEC 81001-5-1 activities (S-prefixed ids)")
    p.add_argument("--legacy", action="store_true", help="legacy software (IEC 62304 4.4) is part of this release")
    p.add_argument("--list", action="store_true", help="print the ids required for --class (and --security) and exit")
    p.add_argument("--template", action="store_true", help="print a blank assessment CSV for --class and exit")
    p.add_argument("--sample", action="store_true", help="run on a built-in class B + security example")
    p.add_argument("--output", choices=["text", "json"], default="text")
    p.add_argument("--json", action="store_true", help="shorthand for --output json")
    a = p.parse_args(argv)
    if a.json:
        a.output = "json"
    if a.sample:
        a.cls, a.security = SAMPLE_CLASS, True
    if (a.list or a.template or a.assessment) and not a.cls:
        print("error: --class A|B|C is required (run software_safety_classifier.py first)", file=sys.stderr)
        return 3
    if a.list:
        reqs = catalogue(a.cls, a.security)
        if a.output == "json":
            print(json.dumps([{"id": i, "title": t, "ref": r, "na_allowed": na} for i, t, r, na in reqs], indent=2))
        else:
            for i, t, r, na in reqs:
                print(f"{i:<8} {'NA ok ' if na else 'always'}  {t}")
            print(f"\n{len(reqs)} ids for class {a.cls}" + (" with IEC 81001-5-1" if a.security else ""))
        return 0
    if a.template:
        print("id,status,evidence,justification,owner")
        for i, *_ in catalogue(a.cls, a.security):
            print(f"{i},NOT_MET,,,")
        return 0
    try:
        if a.sample:
            text = sample_text()
        else:
            if not a.assessment:
                p.print_usage(sys.stderr)
                print("error: give --assessment, --list, --template or --sample", file=sys.stderr)
                return 3
            with open(a.assessment, newline="", encoding="utf-8-sig") as fh:
                text = fh.read()
        out = run(text, a.cls, a.security, a.legacy)
    except (OSError, ValueError, csv.Error) as e:
        if a.output == "json":
            print(json.dumps({"verdict": "INVALID_INPUT", "errors": [str(e)]}, indent=2))
        else:
            print(f"error: {e}", file=sys.stderr)
        return 3
    print(json.dumps(out, indent=2) if a.output == "json" else render(out))
    return {"BLOCKED": 4, "GAPS": 2, "READY": 0}[out["verdict"]]


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/software_safety_classifier.py (inlined — save as software_safety_classifier.py to run)

```python
#!/usr/bin/env python3
"""Classify medical device software under IEC 62304, the FDA documentation level and FDA section 524B.

Reads one row per software system or software item and answers three questions
that teams routinely answer with the wrong input:

  1. IEC 62304:2006+A1:2015 software safety class (A, B, C), clause 4.3.
     A1 rule (Figure 3): software that cannot contribute to a hazardous
     situation is class A; so is software whose contribution leaves an
     acceptable risk once risk control measures EXTERNAL to the software system
     are applied. Otherwise the severity of the possible injury decides:
     non-serious -> B, serious injury or death -> C. Unclassified -> C.
     Items inherit the class of the system they belong to unless a documented
     segregation rationale justifies a lower class, and a system is never lower
     than its highest item.
  2. FDA documentation level (Content of Premarket Submissions for Device
     Software Functions, June 2023): Enhanced when a failure or flaw could
     present a hazardous situation with a probable risk of death or serious
     injury, assessed BEFORE risk control measures. Class III devices and
     device constituents of combination products are generally Enhanced.
     A product can therefore be IEC 62304 class B and FDA Enhanced.
  3. FDA "cyber device" (FD&C Act section 524B(c), 21 U.S.C. 360n-2):
     software validated/installed/authorised by the sponsor + ability to
     connect to the internet + technological characteristics that could be
     vulnerable to cybersecurity threats. If yes, 524B(b)(1)-(3) items are due
     in the premarket submission.

CSV columns (header required; one row per software system or item):
  id                      unique id
  parent                  id of the containing system/item ('' for a software system)
  contributes_to_hazard   yes | no | unknown      can it contribute to a hazardous situation?
  external_control        description of risk control external to this software system ('' if none)
  external_control_verified  yes | no           verified, e.g. by test or usability evaluation
  acceptable_after_external  yes | no | ''      residual risk acceptable once the external control works
  severity                none | non-serious | serious | death | unknown   worst-case possible injury
                          AFTER external risk controls (A1); before them only if there are none
  segregation_rationale   architecture argument for an item class lower than its parent ('' if none)
  claimed_class           A | B | C | ''        class the team has documented today
  -- FDA columns (only read on software system rows; leave blank outside the US) --
  probable_serious_harm_before_controls  yes | no | ''
  device_class_us         I | II | III | ''
  combination_product     yes | no | ''
  internet_capable        yes | no | ''         any ability to connect to the internet, even indirectly
  software_by_sponsor     yes | no | ''

Findings
  CLAIM_TOO_LOW           claimed class lower than the class the inputs support      BLOCKER
  UNVERIFIED_EXTERNAL     an external control is used to lower the class but not verified  BLOCKER
  ITEM_BELOW_PARENT       item classed below its parent without a segregation rationale    BLOCKER
  SYSTEM_BELOW_ITEM       system classed below one of its items                            BLOCKER
  UNKNOWN_INPUT           contribution or severity unknown: treated as class C             HIGH
  ENHANCED_GAP            62304 class A/B but FDA Enhanced documentation applies           HIGH
  CYBER_DEVICE            524B applies: plan, processes, SBOM due in the submission        HIGH
  CLAIM_HIGHER            claimed class above the computed one (allowed; costs effort)     INFO

Deterministic, stdlib only, no network. It applies the rules to the inputs it is
given; the hazard analysis behind those inputs comes from the ISO 14971 risk
management file, and a notified body or FDA reviewer can read borderline
severity calls differently. Clause references are to IEC 62304:2006+A1:2015;
check wording against your licensed copy.

Exit codes:
    0  CLASSIFIED (no findings above INFO)
    2  FINDINGS (HIGH)
    3  invalid input
    4  BLOCKED
"""

import argparse
import csv
import io
import json
import sys

RANK = {"A": 1, "B": 2, "C": 3}
YES = {"yes", "y", "true", "1"}
NO = {"no", "n", "false", "0"}
SEVERITIES = {"none", "non-serious", "serious", "death", "unknown"}
COLUMNS = ["id", "parent", "contributes_to_hazard", "external_control", "external_control_verified",
           "acceptable_after_external", "severity", "segregation_rationale", "claimed_class"]
SEV = {"BLOCKER": 4, "HIGH": 2, "INFO": 0}

SAMPLE = """id,parent,contributes_to_hazard,external_control,external_control_verified,acceptable_after_external,severity,segregation_rationale,claimed_class,probable_serious_harm_before_controls,device_class_us,combination_product,internet_capable,software_by_sponsor
INF-SYS,,yes,hardware pressure-limit valve,yes,no,serious,,B,yes,II,no,yes,yes
INF-UI,INF-SYS,yes,,,,serious,,B,,,,,
INF-DOSE,INF-SYS,yes,,,,serious,,C,,,,,
INF-LOG,INF-SYS,no,,,,none,runs as separate process on a separate core; read-only queue from INF-DOSE,A,,,,,
VIEW-SYS,,yes,clinician confirms every value against the source image,no,yes,non-serious,,A,no,II,no,yes,yes
"""


def norm(v):
    return (v or "").strip()


def yn(v):
    v = norm(v).lower()
    if v in YES:
        return "yes"
    if v in NO:
        return "no"
    return "" if v == "" else "bad"


def parse(text):
    rows = list(csv.DictReader(io.StringIO(text)))
    if not rows:
        raise ValueError("no rows")
    missing = [c for c in COLUMNS if c not in rows[0]]
    if missing:
        raise ValueError(f"missing columns: {', '.join(missing)}")
    seen = {}
    for i, r in enumerate(rows, 2):
        rid = norm(r["id"])
        if not rid:
            raise ValueError(f"line {i}: empty id")
        if rid in seen:
            raise ValueError(f"line {i}: duplicate id {rid}")
        sev = norm(r["severity"]).lower() or "unknown"
        if sev not in SEVERITIES:
            raise ValueError(f"line {i}: severity must be one of {sorted(SEVERITIES)}")
        cc = norm(r["claimed_class"]).upper()
        if cc and cc not in RANK:
            raise ValueError(f"line {i}: claimed_class must be A, B, C or blank")
        for col in ("contributes_to_hazard", "external_control_verified", "acceptable_after_external"):
            if yn(r[col]) == "bad" and norm(r[col]).lower() != "unknown":
                raise ValueError(f"line {i}: {col} must be yes, no or blank")
        r = {k: norm(v) for k, v in r.items() if k}
        r["severity"] = sev
        r["claimed_class"] = cc
        seen[rid] = r
    for rid, r in seen.items():
        if r["parent"] and r["parent"] not in seen:
            raise ValueError(f"{rid}: parent {r['parent']} not found")
    # cycle check
    for rid in seen:
        walk, cur = set(), rid
        while seen[cur]["parent"]:
            if cur in walk:
                raise ValueError(f"{rid}: parent chain loops")
            walk.add(cur)
            cur = seen[cur]["parent"]
    return seen


def own_class(r, findings):
    """Class from this row's own inputs, per IEC 62304 A1 4.3 / Figure 3."""
    rid = r["id"]
    contrib = norm(r["contributes_to_hazard"]).lower()
    if contrib in NO:
        return "A", "cannot contribute to a hazardous situation (4.3)"
    if contrib not in YES:
        findings.append(("HIGH", "UNKNOWN_INPUT", rid,
                         "contribution to a hazardous situation not established: treated as class C until the risk analysis says otherwise (4.3)"))
        return "C", "unclassified defaults to C"
    if r["external_control"]:
        acc = yn(r["acceptable_after_external"])
        ver = yn(r["external_control_verified"])
        if acc == "yes" and ver == "yes":
            return "A", f"risk acceptable after external control '{r['external_control']}' (4.3, Figure 3)"
        if acc == "yes" and ver != "yes":
            findings.append(("BLOCKER", "UNVERIFIED_EXTERNAL", rid,
                             f"external control '{r['external_control']}' is relied on for class A but is not verified; "
                             "verify it (test, or usability evaluation for a human check) or classify without it"))
    sev = r["severity"]
    if sev == "unknown":
        findings.append(("HIGH", "UNKNOWN_INPUT", rid, "worst-case severity unknown: treated as class C"))
        return "C", "severity unknown"
    if sev == "none":
        findings.append(("HIGH", "UNKNOWN_INPUT", rid,
                         "contributes to a hazardous situation but severity 'none' is contradictory: treated as class C; fix the risk analysis"))
        return "C", "contradictory inputs"
    if sev == "non-serious":
        return "B", "possible injury is non-serious (4.3)"
    return "C", "possible injury is serious or death (4.3)"


def classify(rows):
    findings = []
    own = {}
    why = {}
    for rid, r in rows.items():
        own[rid], why[rid] = own_class(r, findings)
    children = {}
    for rid, r in rows.items():
        if r["parent"]:
            children.setdefault(r["parent"], []).append(rid)

    def subtree_max(rid):
        best = own[rid]
        for c in children.get(rid, []):
            m = subtree_max(c)
            if RANK[m] > RANK[best]:
                best = m
        return best

    computed = {}

    def resolve(rid, parent_cls):
        r = rows[rid]
        cls = subtree_max(rid)
        reason = why[rid]
        if parent_cls and RANK[cls] < RANK[parent_cls]:
            if r["segregation_rationale"]:
                reason += f"; lower than parent via segregation: {r['segregation_rationale']}"
            else:
                cls = parent_cls
                reason = f"inherits class {parent_cls} from {r['parent']} (no segregation rationale)"
        computed[rid] = (cls, reason)
        for c in children.get(rid, []):
            resolve(c, cls)

    for rid, r in rows.items():
        if not r["parent"]:
            resolve(rid, None)

    for rid, r in rows.items():
        cls = computed[rid][0]
        cc = r["claimed_class"]
        if not cc:
            continue
        if RANK[cc] < RANK[cls]:
            findings.append(("BLOCKER", "CLAIM_TOO_LOW", rid,
                             f"documented as class {cc}, inputs support class {cls}: {computed[rid][1]}"))
        elif RANK[cc] > RANK[cls]:
            findings.append(("INFO", "CLAIM_HIGHER", rid,
                             f"documented as class {cc}, inputs support {cls}; allowed, but every {cc}-only activity is now owed"))
        if r["parent"]:
            pc = rows[r["parent"]]["claimed_class"]
            if pc and RANK[cc] < RANK[pc] and not r["segregation_rationale"]:
                findings.append(("BLOCKER", "ITEM_BELOW_PARENT", rid,
                                 f"claimed {cc} under parent claimed {pc} with no segregation rationale (4.3; 5.3.5 for class C)"))
            if pc and RANK[cc] > RANK[pc]:
                findings.append(("BLOCKER", "SYSTEM_BELOW_ITEM", r["parent"],
                                 f"claimed {pc} but contains {rid} claimed {cc}; a system takes its highest item's class"))
    return computed, findings


def fda(rows, computed, findings):
    out = {}
    for rid, r in rows.items():
        if r["parent"]:
            continue
        cols = [r.get(k, "") for k in ("probable_serious_harm_before_controls", "device_class_us",
                                       "combination_product", "internet_capable", "software_by_sponsor")]
        if not any(cols):
            continue
        reasons = []
        if yn(r.get("probable_serious_harm_before_controls")) == "yes":
            reasons.append("failure could present a probable risk of death or serious injury before risk controls")
        if norm(r.get("device_class_us")).upper() == "III":
            reasons.append("Class III device (generally Enhanced)")
        if yn(r.get("combination_product")) == "yes":
            reasons.append("device constituent of a combination product (generally Enhanced)")
        level = "Enhanced" if reasons else "Basic"
        if level == "Enhanced" and computed[rid][0] in ("A", "B"):
            findings.append(("HIGH", "ENHANCED_GAP", rid,
                             f"IEC 62304 class {computed[rid][0]} but FDA Enhanced documentation: submit SDS, unit and integration "
                             "test protocols/reports and a full configuration management and maintenance plan"))
        cyber = yn(r.get("internet_capable")) == "yes" and yn(r.get("software_by_sponsor")) != "no"
        if cyber:
            findings.append(("HIGH", "CYBER_DEVICE", rid,
                             "FD&C Act 524B applies: submit a postmarket vulnerability plan incl. coordinated disclosure (b)(1), "
                             "processes for cybersecurity assurance and patch cadence (b)(2), SBOM (b)(3)"))
        out[rid] = {"documentation_level": level, "reasons": reasons or ["no Enhanced criterion met"],
                    "cyber_device_524B": cyber}
    return out


def run(text):
    rows = parse(text)
    computed, findings = classify(rows)
    fda_out = fda(rows, computed, findings)
    worst = max([SEV[f[0]] for f in findings] or [0])
    verdict = {4: "BLOCKED", 2: "FINDINGS", 0: "CLASSIFIED"}[worst]
    order = {"BLOCKER": 0, "HIGH": 1, "INFO": 2}
    findings.sort(key=lambda f: (order[f[0]], f[2]))
    return {
        "verdict": verdict,
        "standard": "IEC 62304:2006+A1:2015 clause 4.3; FDA device software functions guidance (2023); FD&C Act 524B",
        "classes": [{"id": rid, "parent": rows[rid]["parent"], "class": c, "reason": why,
                     "claimed": rows[rid]["claimed_class"] or None} for rid, (c, why) in computed.items()],
        "fda": fda_out,
        "findings": [{"severity": s, "code": c, "id": i, "detail": d} for s, c, i, d in findings],
        "note": "Inputs come from the ISO 14971 risk management file. Borderline severity calls go to the notified body or FDA reviewer.",
    }


def render(out):
    lines = [f"IEC 62304 / FDA software classification: {out['verdict']}", ""]
    lines.append(f"{'id':<12} {'parent':<10} {'class':<6} {'claimed':<8} reason")
    for c in out["classes"]:
        lines.append(f"{c['id']:<12} {c['parent'] or '-':<10} {c['class']:<6} {c['claimed'] or '-':<8} {c['reason']}")
    if out["fda"]:
        lines.append("")
        for rid, f in out["fda"].items():
            lines.append(f"FDA {rid}: {f['documentation_level']} documentation ({'; '.join(f['reasons'])}); "
                         f"cyber device under 524B: {'yes' if f['cyber_device_524B'] else 'no'}")
    if out["findings"]:
        lines.append("")
        for f in out["findings"]:
            lines.append(f"[{f['severity']}] {f['code']} {f['id']}: {f['detail']}")
    lines += ["", out["note"]]
    return "\n".join(lines)


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__.split("\n\n")[0],
                                formatter_class=argparse.RawDescriptionHelpFormatter,
                                epilog="Exit codes: 0 classified, 2 findings, 3 invalid input, 4 blocked.")
    p.add_argument("--inventory", help="software systems/items CSV (see module docstring for columns)")
    p.add_argument("--template", action="store_true", help="print a blank CSV header and exit")
    p.add_argument("--sample", action="store_true", help="run on a built-in infusion-pump example")
    p.add_argument("--output", choices=["text", "json"], default="text")
    p.add_argument("--json", action="store_true", help="shorthand for --output json")
    a = p.parse_args(argv)
    if a.json:
        a.output = "json"
    if a.template:
        print(SAMPLE.splitlines()[0])
        return 0
    try:
        if a.sample:
            text = SAMPLE
        else:
            if not a.inventory:
                p.print_usage(sys.stderr)
                print("error: give --inventory, --template or --sample", file=sys.stderr)
                return 3
            with open(a.inventory, newline="", encoding="utf-8-sig") as fh:
                text = fh.read()
        out = run(text)
    except (OSError, ValueError, csv.Error) as e:
        if a.output == "json":
            print(json.dumps({"verdict": "INVALID_INPUT", "errors": [str(e)]}, indent=2))
        else:
            print(f"error: {e}", file=sys.stderr)
        return 3
    print(json.dumps(out, indent=2) if a.output == "json" else render(out))
    return {"BLOCKED": 4, "FINDINGS": 2, "CLASSIFIED": 0}[out["verdict"]]


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/soup_register_check.py (inlined — save as soup_register_check.py to run)

```python
#!/usr/bin/env python3
"""Check a SOUP / third-party component register against IEC 62304, IEC 81001-5-1 and FDA 524B, and against the SBOM.

SOUP (software of unknown provenance) is the usual place a 62304 file falls
apart: an entry with no version, a class C product whose SOUP has no stated
requirements, an anomaly list nobody read since the last release, a library
past end of support with no plan, and an SBOM that lists different components
than the register.

Checks per register row
  8.1.2   every SOUP item: title, manufacturer, unique designator (version)    all classes
  5.3.3   functional and performance requirements the item must meet           class B, C
  5.3.4   system hardware and software the item needs                          class B, C
  7.1.3   published anomaly list evaluated (date of last review)               class B, C
  81001-5-1 4.1.5 / 4.3  third-party item category: maintained | supported | required (nested
          categories per Interpretation Sheet 1:2025; the narrowest that is true)
  524B(b)(1)/(3) cyber devices: vulnerability monitoring in place, item in the SBOM

CSV columns (header required)
  id, name, version, supplier, used_in_class (A|B|C), functional_requirements,
  hw_sw_requirements, anomaly_list_source, anomaly_review_date (YYYY-MM-DD),
  support_category (maintained|supported|required), end_of_support (YYYY-MM-DD or ''),
  eos_plan, vuln_monitoring (yes|no), purl

Findings
  NO_VERSION            no unique designator: the item cannot be identified (8.1.2)        BLOCKER
  MISSING_REQUIREMENTS  class B/C item with no functional/performance or HW/SW requirements  BLOCKER
  ANOMALIES_NOT_REVIEWED class B/C item with no anomaly-list review (7.1.3)                  BLOCKER
  PAST_END_OF_SUPPORT   end of support passed and no plan recorded                          BLOCKER
  NO_VULN_MONITORING    cyber device (--cyber-device) item without vulnerability monitoring  BLOCKER
  STALE_ANOMALY_REVIEW  anomaly review older than --max-review-days (default 180)           HIGH
  EOS_SOON              end of support within --eos-warn-days (default 365)                 HIGH
  NO_SUPPORT_CATEGORY   no 81001-5-1 risk-transfer category                                  HIGH
  CATEGORY_STALE        past end of support but still 'maintained'/'supported' (ISH1:2025)    HIGH
  NOT_IN_SBOM           register item missing from the SBOM (--sbom)                         HIGH
  NOT_IN_REGISTER       SBOM component missing from the register (--sbom)                    HIGH
  NO_PURL               no package URL / identifier for vulnerability matching               INFO

The review-age and end-of-support windows are this skill's defaults, not
values from any standard: set them to your SOP. Deterministic, stdlib only, no
network; it never queries a vulnerability database.

Exit codes:
    0  PASS
    2  FINDINGS
    3  invalid input
    4  BLOCKED
"""

import argparse
import csv
import datetime as dt
import io
import json
import sys

COLUMNS = ["id", "name", "version", "supplier", "used_in_class", "functional_requirements", "hw_sw_requirements",
           "anomaly_list_source", "anomaly_review_date", "support_category", "end_of_support", "eos_plan",
           "vuln_monitoring", "purl"]
CATS = {"maintained", "supported", "required"}
SEV = {"BLOCKER": 4, "HIGH": 2, "INFO": 0}
UNVERSIONED = {"", "latest", "*", "any", "unknown", "n/a", "na"}

SAMPLE = """id,name,version,supplier,used_in_class,functional_requirements,hw_sw_requirements,anomaly_list_source,anomaly_review_date,support_category,end_of_support,eos_plan,vuln_monitoring,purl
S1,openssl,3.0.13,OpenSSL Project,C,TLS 1.2+ for device-cloud link; handshake < 500 ms,Linux 5.x; 4 MB RAM,https://openssl-library.org/news/vulnerabilities/,2026-10-02,maintained,2026-09-07,,yes,pkg:generic/openssl@3.0.13
S2,sqlite,3.45.1,SQLite,C,,,https://www.sqlite.org/cves.html,2025-11-20,maintained,,,yes,pkg:generic/sqlite@3.45.1
S3,qt-base,latest,The Qt Company,B,render UI at 30 fps,ARM Cortex-A53; GPU ES 2.0,https://bugreports.qt.io,,supported,2027-03-31,,no,
S4,zlib,1.3.1,zlib,A,,,,,maintained,,,yes,pkg:generic/zlib@1.3.1
"""

SAMPLE_SBOM = {"bomFormat": "CycloneDX", "specVersion": "1.5",
               "components": [{"name": "openssl", "version": "3.0.13"}, {"name": "sqlite", "version": "3.45.1"},
                              {"name": "zlib", "version": "1.3.1"}, {"name": "libcurl", "version": "8.5.0"}]}


def date(v, field, rid):
    v = (v or "").strip()
    if not v:
        return None
    try:
        return dt.date.fromisoformat(v)
    except ValueError:
        raise ValueError(f"{rid}: {field} must be YYYY-MM-DD, got {v!r}")


def sbom_components(doc):
    out = set()
    if isinstance(doc, dict) and doc.get("bomFormat") == "CycloneDX":
        stack = list(doc.get("components") or [])
        while stack:
            c = stack.pop()
            out.add(((c.get("name") or "").lower(), (c.get("version") or "").strip()))
            stack.extend(c.get("components") or [])
    elif isinstance(doc, dict) and "spdxVersion" in doc:
        for pk in doc.get("packages") or []:
            out.add(((pk.get("name") or "").lower(), (pk.get("versionInfo") or "").strip()))
    else:
        raise ValueError("SBOM must be CycloneDX or SPDX JSON")
    return out


def run(text, today, max_review, eos_warn, cyber, sbom):
    rows = list(csv.DictReader(io.StringIO(text)))
    if not rows:
        raise ValueError("no rows")
    missing = [c for c in COLUMNS if c not in rows[0]]
    if missing:
        raise ValueError(f"missing columns: {', '.join(missing)}")
    findings, items = [], []
    seen = set()
    for n, r in enumerate(rows, 2):
        r = {k: (v or "").strip() for k, v in r.items() if k}
        rid = r["id"] or f"line{n}"
        if rid in seen:
            raise ValueError(f"line {n}: duplicate id {rid}")
        seen.add(rid)
        cls = r["used_in_class"].upper()
        if cls not in ("A", "B", "C"):
            raise ValueError(f"line {n}: used_in_class must be A, B or C")
        label = f"{r['name'] or '?'}@{r['version'] or '?'}"
        if r["version"].lower() in UNVERSIONED or not r["name"] or not r["supplier"]:
            findings.append(("BLOCKER", "NO_VERSION", rid,
                             f"{label}: SOUP needs title, manufacturer and a unique designator (8.1.2); pin an exact version"))
        if cls in ("B", "C"):
            gaps = [k for k, ref in (("functional_requirements", "5.3.3"), ("hw_sw_requirements", "5.3.4")) if not r[k]]
            if gaps:
                findings.append(("BLOCKER", "MISSING_REQUIREMENTS", rid,
                                 f"{label} in class {cls}: missing {', '.join(gaps)} (5.3.3 / 5.3.4)"))
            rev = date(r["anomaly_review_date"], "anomaly_review_date", rid)
            if not rev:
                findings.append(("BLOCKER", "ANOMALIES_NOT_REVIEWED", rid,
                                 f"{label} in class {cls}: published anomaly list never evaluated (7.1.3)"))
            elif (today - rev).days > max_review:
                findings.append(("HIGH", "STALE_ANOMALY_REVIEW", rid,
                                 f"{label}: anomaly list last reviewed {rev} ({(today - rev).days} days ago; policy {max_review})"))
        eos = date(r["end_of_support"], "end_of_support", rid)
        if eos and eos < today and not r["eos_plan"]:
            findings.append(("BLOCKER", "PAST_END_OF_SUPPORT", rid,
                             f"{label}: end of support {eos} passed with no recorded plan (replace, take over maintenance, or accept with risk rationale)"))
        elif eos and (eos - today).days <= eos_warn and eos >= today:
            findings.append(("HIGH", "EOS_SOON", rid, f"{label}: end of support {eos} within {eos_warn} days"))
        cat = r["support_category"].lower()
        if eos and eos < today and cat in ("maintained", "supported"):
            findings.append(("HIGH", "CATEGORY_STALE", rid,
                             f"{label}: past end of support but categorised '{cat}'; with no upstream updates it is "
                             "'required' in practice (81001-5-1 4.3, ISH1:2025): re-evaluate 6.3.x and tell operators"))
        if cat not in CATS:
            findings.append(("HIGH", "NO_SUPPORT_CATEGORY", rid,
                             f"{label}: give the IEC 81001-5-1 risk-transfer category (maintained, supported or required)"))
        if cyber and r["vuln_monitoring"].lower() not in ("yes", "y", "true"):
            findings.append(("BLOCKER", "NO_VULN_MONITORING", rid,
                             f"{label}: cyber device under 524B(b)(1) needs postmarket vulnerability monitoring for every component"))
        if not r["purl"]:
            findings.append(("INFO", "NO_PURL", rid, f"{label}: no purl/CPE, so vulnerability feeds cannot be matched automatically"))
        items.append({"id": rid, "name": r["name"], "version": r["version"], "class": cls, "category": cat or None})
    if sbom is not None:
        comps = sbom_components(sbom)
        reg = {(i["name"].lower(), i["version"]) for i in items}
        for i in items:
            if (i["name"].lower(), i["version"]) not in comps:
                findings.append(("HIGH", "NOT_IN_SBOM", i["id"], f"{i['name']}@{i['version']} is in the register but not the SBOM"))
        for name, ver in sorted(comps - reg):
            findings.append(("HIGH", "NOT_IN_REGISTER", name,
                             f"{name}@{ver} is in the SBOM but not the SOUP register: assess it or remove it from the build"))
    worst = max([SEV[f[0]] for f in findings] or [0])
    verdict = {4: "BLOCKED", 2: "FINDINGS", 0: "PASS"}[worst]
    order = {"BLOCKER": 0, "HIGH": 1, "INFO": 2}
    findings.sort(key=lambda f: (order[f[0]], f[2]))
    return {"verdict": verdict, "as_of": today.isoformat(), "items": len(items), "cyber_device": cyber,
            "sbom_checked": sbom is not None,
            "findings": [{"severity": s, "code": c, "id": i, "detail": d} for s, c, i, d in findings],
            "note": "Windows (review age, end-of-support warning) are policy defaults; set them to your SOP. "
                    "No vulnerability database is queried."}


def render(out):
    lines = [f"SOUP register check: {out['verdict']} ({out['items']} items, as of {out['as_of']}"
             + (", cyber device" if out["cyber_device"] else "") + (", SBOM compared" if out["sbom_checked"] else "") + ")", ""]
    for f in out["findings"]:
        lines.append(f"[{f['severity']}] {f['code']} {f['id']}: {f['detail']}")
    lines += ["", out["note"]]
    return "\n".join(lines)


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__.split("\n\n")[0],
                                formatter_class=argparse.RawDescriptionHelpFormatter,
                                epilog="Exit codes: 0 pass, 2 findings, 3 invalid input, 4 blocked.")
    p.add_argument("--register", help="SOUP register CSV (columns in module docstring)")
    p.add_argument("--sbom", help="CycloneDX or SPDX JSON to compare against the register")
    p.add_argument("--cyber-device", action="store_true", help="the device is a 524B cyber device")
    p.add_argument("--today", help="evaluate as of this date (YYYY-MM-DD); default today")
    p.add_argument("--max-review-days", type=int, default=180, help="anomaly review age policy (default 180)")
    p.add_argument("--eos-warn-days", type=int, default=365, help="end-of-support warning window (default 365)")
    p.add_argument("--template", action="store_true", help="print the CSV header and exit")
    p.add_argument("--sample", action="store_true", help="run on a built-in register and SBOM")
    p.add_argument("--output", choices=["text", "json"], default="text")
    p.add_argument("--json", action="store_true", help="shorthand for --output json")
    a = p.parse_args(argv)
    if a.json:
        a.output = "json"
    if a.template:
        print(",".join(COLUMNS))
        return 0
    try:
        today = dt.date.fromisoformat(a.today) if a.today else dt.date.today()
        sbom = None
        if a.sample:
            text, sbom, a.cyber_device = SAMPLE, SAMPLE_SBOM, True
            if not a.today:
                today = dt.date(2026, 11, 11)
        else:
            if not a.register:
                p.print_usage(sys.stderr)
                print("error: give --register, --template or --sample", file=sys.stderr)
                return 3
            with open(a.register, newline="", encoding="utf-8-sig") as fh:
                text = fh.read()
            if a.sbom:
                with open(a.sbom, encoding="utf-8") as fh:
                    sbom = json.load(fh)
        out = run(text, today, a.max_review_days, a.eos_warn_days, a.cyber_device, sbom)
    except (OSError, ValueError, csv.Error) as e:
        if a.output == "json":
            print(json.dumps({"verdict": "INVALID_INPUT", "errors": [str(e)]}, indent=2))
        else:
            print(f"error: {e}", file=sys.stderr)
        return 3
    print(json.dumps(out, indent=2) if a.output == "json" else render(out))
    return {"BLOCKED": 4, "FINDINGS": 2, "PASS": 0}[out["verdict"]]


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/trace_matrix_check.py (inlined — save as trace_matrix_check.py to run)

```python
#!/usr/bin/env python3
"""Check a medical device software trace matrix: system requirement -> software requirement -> test, and hazard -> risk control -> verification.

Notified bodies and FDA reviewers ask for the trace matrix first and read raw
test data second. This script finds the breaks before they do: software
requirements with no parent, requirements no test covers, failed or unrun
tests at release with no recorded anomaly, and software risk control measures
that trace to no hazard or have no passing verification.

CSV columns (header required; one row per software requirement)
  req_id            software requirement id
  system_req        parent system requirement id(s), ';'-separated
  is_risk_control   yes | no   the requirement implements a risk control measure (5.2.3)
  hazard_ids        hazard / hazardous situation id(s) from the risk file, ';'-separated
  tests             test case id(s), ';'-separated
  results           result per test in the same order: pass | fail | not_run
  anomaly_ids       problem report / anomaly id(s) recorded for a fail or not_run, ';'-separated

Findings (IEC 62304:2006+A1:2015 references; class-dependent ones need --class)
  RC_NO_HAZARD       risk control with no hazard id (7.3.3, class B/C)              BLOCKER
  RC_UNVERIFIED      risk control without a passing test (7.3.1, class B/C)          BLOCKER
  UNTESTED           requirement with no test (5.7.1)            BLOCKER with --release, else HIGH
  OPEN_RESULT        fail or not_run with no anomaly id (5.8.1, 5.8.2)  BLOCKER with --release, else HIGH
  RESIDUAL_ANOMALY   fail or not_run with an anomaly id: evaluate it (5.8.2; 5.8.3 for B/C)  HIGH
  NO_SYSTEM_TRACE    software requirement with no parent system requirement (5.2.1) HIGH
  RESULT_MISMATCH    number of results differs from number of tests                 invalid input

Deterministic, stdlib only, no network. A link in the matrix is not proof the
test verifies the requirement; reviewers still read the test.

Exit codes:
    0  TRACED
    2  FINDINGS
    3  invalid input
    4  BLOCKED
"""

import argparse
import csv
import io
import json
import sys

COLUMNS = ["req_id", "system_req", "is_risk_control", "hazard_ids", "tests", "results", "anomaly_ids"]
RESULTS = {"pass", "fail", "not_run"}
SEV = {"BLOCKER": 4, "HIGH": 2}

SAMPLE = """req_id,system_req,is_risk_control,hazard_ids,tests,results,anomaly_ids
SWR-001,SYS-010,no,,TC-001;TC-002,pass;pass,
SWR-002,SYS-011,yes,HAZ-03,TC-003,pass,
SWR-003,SYS-011,yes,,TC-004,fail,
SWR-004,,no,,TC-005,pass,
SWR-005,SYS-012,no,,,,
SWR-006,SYS-013,no,,TC-006,fail,PR-117
SWR-007,SYS-014,yes,HAZ-07,TC-007,not_run,
"""


def split(v):
    return [x.strip() for x in (v or "").split(";") if x.strip()]


def run(text, cls, release):
    rows = list(csv.DictReader(io.StringIO(text)))
    if not rows:
        raise ValueError("no rows")
    missing = [c for c in COLUMNS if c not in rows[0]]
    if missing:
        raise ValueError(f"missing columns: {', '.join(missing)}")
    bc = cls in ("B", "C")
    findings, seen = [], set()
    stats = {"requirements": 0, "risk_controls": 0, "tested": 0, "all_pass": 0}
    gate = "BLOCKER" if release else "HIGH"
    for n, r in enumerate(rows, 2):
        rid = (r["req_id"] or "").strip()
        if not rid:
            raise ValueError(f"line {n}: empty req_id")
        if rid in seen:
            raise ValueError(f"line {n}: duplicate req_id {rid}")
        seen.add(rid)
        tests, results = split(r["tests"]), [x.lower() for x in split(r["results"])]
        if len(tests) != len(results):
            raise ValueError(f"{rid}: {len(tests)} tests but {len(results)} results (RESULT_MISMATCH)")
        bad = [x for x in results if x not in RESULTS]
        if bad:
            raise ValueError(f"{rid}: results must be pass, fail or not_run, got {bad}")
        rc = (r["is_risk_control"] or "").strip().lower() in ("yes", "y", "true")
        anomalies = split(r["anomaly_ids"])
        stats["requirements"] += 1
        stats["risk_controls"] += rc
        if not split(r["system_req"]):
            findings.append(("HIGH", "NO_SYSTEM_TRACE", rid, "no parent system requirement (5.2.1)"))
        if not tests:
            findings.append((gate, "UNTESTED", rid, "no test covers this requirement (5.7.1)"))
        else:
            stats["tested"] += 1
            if all(x == "pass" for x in results):
                stats["all_pass"] += 1
        open_ = [t for t, x in zip(tests, results) if x != "pass"]
        if open_:
            if anomalies:
                findings.append(("HIGH", "RESIDUAL_ANOMALY", rid,
                                 f"{', '.join(open_)} not passing; anomaly {', '.join(anomalies)} must be documented"
                                 + (" and evaluated for safety (5.8.2, 5.8.3)" if bc else " (5.8.2)")))
            else:
                findings.append((gate, "OPEN_RESULT", rid,
                                 f"{', '.join(open_)} failed or not run and no anomaly recorded (5.8.1, 5.8.2)"))
        if rc and bc:
            if not split(r["hazard_ids"]):
                findings.append(("BLOCKER", "RC_NO_HAZARD", rid, "risk control measure traces to no hazard (7.3.3)"))
            if "pass" not in results:
                findings.append(("BLOCKER", "RC_UNVERIFIED", rid, "risk control measure has no passing verification (7.3.1)"))
    worst = max([SEV[f[0]] for f in findings] or [0])
    verdict = {4: "BLOCKED", 2: "FINDINGS", 0: "TRACED"}[worst]
    order = {"BLOCKER": 0, "HIGH": 1}
    findings.sort(key=lambda f: (order[f[0]], f[2]))
    req = stats["requirements"]
    stats["test_coverage_pct"] = round(100 * stats["tested"] / req, 1) if req else 0.0
    return {"verdict": verdict, "software_safety_class": cls, "release_gate": release, "stats": stats,
            "findings": [{"severity": s, "code": c, "id": i, "detail": d} for s, c, i, d in findings],
            "note": "A trace link is not proof of verification; reviewers read the test and its raw data."
                    + ("" if cls else " Pass --class to apply the class B/C risk-control checks.")}


def render(out):
    s = out["stats"]
    lines = [f"Trace matrix check: {out['verdict']}"
             + (f" (class {out['software_safety_class']})" if out["software_safety_class"] else "")
             + (" [release gate]" if out["release_gate"] else ""),
             f"{s['requirements']} requirements, {s['risk_controls']} risk controls, "
             f"{s['test_coverage_pct']}% with a test, {s['all_pass']} fully passing", ""]
    for f in out["findings"]:
        lines.append(f"[{f['severity']}] {f['code']} {f['id']}: {f['detail']}")
    lines += ["", out["note"]]
    return "\n".join(lines)


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__.split("\n\n")[0],
                                formatter_class=argparse.RawDescriptionHelpFormatter,
                                epilog="Exit codes: 0 traced, 2 findings, 3 invalid input, 4 blocked.")
    p.add_argument("--matrix", help="trace matrix CSV (columns in module docstring)")
    p.add_argument("--class", dest="cls", choices=["A", "B", "C"], help="IEC 62304 software safety class")
    p.add_argument("--release", action="store_true", help="release gate: untested requirements and open results block")
    p.add_argument("--template", action="store_true", help="print the CSV header and exit")
    p.add_argument("--sample", action="store_true", help="run on a built-in class C matrix with --release")
    p.add_argument("--output", choices=["text", "json"], default="text")
    p.add_argument("--json", action="store_true", help="shorthand for --output json")
    a = p.parse_args(argv)
    if a.json:
        a.output = "json"
    if a.template:
        print(",".join(COLUMNS))
        return 0
    try:
        if a.sample:
            text, a.cls, a.release = SAMPLE, "C", True
        else:
            if not a.matrix:
                p.print_usage(sys.stderr)
                print("error: give --matrix, --template or --sample", file=sys.stderr)
                return 3
            with open(a.matrix, newline="", encoding="utf-8-sig") as fh:
                text = fh.read()
        out = run(text, a.cls, a.release)
    except (OSError, ValueError, csv.Error) as e:
        if a.output == "json":
            print(json.dumps({"verdict": "INVALID_INPUT", "errors": [str(e)]}, indent=2))
        else:
            print(f"error: {e}", file=sys.stderr)
        return 3
    print(json.dumps(out, indent=2) if a.output == "json" else render(out))
    return {"BLOCKED": 4, "FINDINGS": 2, "TRACED": 0}[out["verdict"]]


if __name__ == "__main__":
    sys.exit(main())
```
