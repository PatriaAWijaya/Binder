---
name: access-lifecycle
description: Use when preparing or running a user access review, checking that leavers lost their access, finding orphaned or ownerless service accounts, answering an auditor's access-control request for SOC 2, ISO 27001, PCI DSS, HIPAA or NIST 800-53, or checking whether a finished review campaign will hold up. Diffs the HR roster against account exports, tests the campaign for coverage, self-review, unremoved revokes and rubber-stamping, and maps every exception to the controls it breaks.
argument-hint: "[HR roster CSV + account export CSV | campaign decisions CSV | access_diff / campaign JSON]"
license: MIT
metadata:
  version: 1.0.0
  build_pattern: "Three deterministic stdlib scripts (roster-vs-export diff, review-campaign checker, control evidence mapper) with blocking exit codes; policy periods required as flags, never defaulted; controls cited to AICPA TSC CC6.1-6.3, NIST SP 800-53 Rev 5 AC-2/AC-2(3)/AC-5, PCI DSS v4.0.1 7.2.4/7.2.5.1/8.2.5/8.2.6, HIPAA 164.308(a)(3)(ii)(C), PCAOB AS 1105.10 and ISO/IEC 27001:2022 Annex A titles"
  distinct_from: "soc2-compliance and information-security-manager-iso27001 (whole-programme readiness and ISMS design); isms-audit-expert (audit programme and findings); this skill runs the joiner/mover/leaver and access-review evidence itself"
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `references/access_review_campaigns.md`
- `references/control_crosswalk.md`
- `references/joiner_mover_leaver_standards.md`
- `assets/access_review_signoff.md`
- `assets/accounts.example.csv`
- `assets/campaign.example.csv`
- `assets/hr_roster.example.csv`
- `scripts/access_diff.py`
- `scripts/access_review_campaign.py`
- `scripts/control_evidence_mapper.py`

Save the scripts together in one folder before running them.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.



References to other skills (paths starting with `../` or naming another skill) are left as written; they resolve to that skill's own staged file in the catalog.


# Access Lifecycle

> **Portability:** 3 stdlib scripts, no network, no IdP or HR connection. Export CSV, run, keep the output as evidence.
> **Not audit advice.** Periods and thresholds are your policy; the scripts make you state them.

Access reviews fail audits in four ordinary ways: the review ran on an incomplete
export, someone approved their own access, a revoke was decided and never
carried out, and leavers kept working accounts nobody looked at. Each script
catches one class of these before the auditor does.

## Workflow

```bash
# 1 - Diff: who has access that the HR roster says they should not?
python3 the `scripts/access_diff.py` section below --roster hr_roster.csv --accounts accounts.csv \
  --inactive-days 90 --privileged-review-days 90 --as-of 2026-10-31
# 2 - Campaign: did the review cover everything, and did the revokes happen?
python3 the `scripts/access_review_campaign.py` section below --decisions campaign.csv --population accounts.csv \
  --remediation-days 10 --close-date 2026-10-20
# 3 - Map: which controls do the exceptions break, and what evidence do you keep?
python3 the `scripts/control_evidence_mapper.py` section below --diff diff.json --campaign campaign.json --framework soc2,iso27001
```

**Step 1** joins each account to the roster on employee ID, then email. A
terminated person with an enabled account is a blocker; one who logged in after
their exit date is a worse one. Accounts that match nobody are orphans; service
accounts need a named owner. Inactivity and privileged-review age use your periods.

**Step 2** checks the campaign against the export it was built from. An enabled
account missing from the campaign means the review did not cover the population,
whatever the sign-off sheet says. It also catches undecided lines, self-review,
revokes not removed inside your window, late decisions, and a reviewer who kept
every line of a large batch at machine speed.

**Step 3** turns findings into a per-control table: FAIL, EXCEPTIONS,
NO_EXCEPTIONS, PARTLY_TESTED, NOT_TESTED or NOT_COVERED, each with what an
auditor tests and the evidence to keep. There is no PASS.

## The gates block on (exit 4)

1. A leaver with an enabled account, or any login after the exit date.
2. A privileged orphan account, or a privileged service account with no owner.
3. An enabled account the campaign never reviewed.
4. An undecided line, a self-review, or a decision with no reviewer named.
5. A revoke or modify with no removal recorded past your remediation window.

## Hard rules

- **Periods are policy.** `--inactive-days` and `--remediation-days` have no default. PCI DSS 8.2.6 says 90 days; your policy may differ.
- **Prove removals by re-export.** A closed ticket is not evidence the access is gone.
- **The export is evidence too.** Keep the query, the pull time and the row count (PCAOB AS 1105.10).
- **A rubber-stamp flag is a signal, not proof.** Ask the reviewer what they checked; do not call it fraud.
- **No PASS from a script.** Operating effectiveness is the auditor's conclusion.

## Scripts

| Script | Role | Exit codes |
|---|---|---|
| the `scripts/access_diff.py` section below | Roster vs account export: leavers, orphans, ownerless service accounts, movers, privileged review age, inactivity | 0 clean · 2 findings · 3 bad input · 4 blocked |
| the `scripts/access_review_campaign.py` section below | Population coverage, undecided, self-review, unremoved revokes, late decisions, rubber-stamp signal | 0 · 2 · 3 · 4 incomplete |
| the `scripts/control_evidence_mapper.py` section below | Findings → per-control status for ISO 27001, SOC 2, NIST 800-53, PCI DSS, HIPAA, SOX IPE | 0 · 2 exceptions · 3 · 4 fail |

All support `--help`, `--sample` and `--output json`.

## References and assets

- the `references/joiner_mover_leaver_standards.md` section below — what each framework requires for provisioning, change and removal (7 sources)
- the `references/access_review_campaigns.md` section below — population, reviewers, cadence, remediation, what auditors reject (6 sources)
- the `references/control_crosswalk.md` section below — finding codes to controls across six frameworks, with the caveats (7 sources)
- the `assets/hr_roster.example.csv` section below, the `assets/accounts.example.csv` section below, the `assets/campaign.example.csv` section below — input formats
- the `assets/access_review_signoff.md` section below — campaign sign-off with the evidence fields a reviewer fills in

## references/access_review_campaigns.md (inlined)

# Access review campaigns that survive an audit

A campaign is a population, a set of decisions and a set of removals. Auditors test
all three, and most rejected campaigns fail on the first.

Confidence key: 🟢 read in the primary source · 🟡 secondary or practitioner source · 🔴 recommendation.

## 1. Population: the review is only as complete as the export

PCAOB AS 1105.10: when using information produced by the company, the auditor
evaluates whether it is sufficient and appropriate, which includes testing its
accuracy and completeness, or testing the controls over it. 🟢 [AS1105] A user
access review run on an export that left out a system, a domain or the service
accounts did not review the population, however carefully each line was decided.

What to keep with every campaign: 🔴
- the query or report name and its parameters;
- the pull timestamp and who pulled it;
- the row count, reconciled to the source system's own count.

`access_review_campaign.py --population` compares the campaign to the export.
An enabled account missing from the campaign blocks. A campaign line with no
matching account means the campaign was built from a different pull.

## 2. Reviewers

- Users may not review their own access. 🟡 [SD] It is also a segregation-of-duties
  failure in ISO 27001 A.5.3 and NIST AC-5. 🟢 [NIST]
- Every decision names a reviewer. An anonymous "keep" is not evidence of review.
- The reviewer should know the role: the line manager for business access, the
  system owner for privileged and service accounts. 🔴

## 3. Decisions and rubber-stamping

"All access should be reviewed," and a cover-page sign-off over a list nobody
read is rejected. 🟡 [SD] PCAOB Staff Audit Practice Alert 11 makes the general
point for review controls: the auditor tests the precision of the review, not the
signature. 🟢 [SAPA11]

The rubber-stamp signal (default: 20 or more lines, all keep, a median of 10
seconds or less between decisions) is a prompt to ask the reviewer what they
checked. It is not proof they did not. Thresholds are flags because what is
plausible depends on how much context the review tool shows. 🔴

## 4. Cadence

| Source | Cadence |
|---|---|
| PCI DSS v4.0.1 7.2.4 | All user accounts, including third-party and vendor accounts, at least once every six months 🟢 [PCI] |
| PCI DSS v4.0.1 7.2.5.1 | Application and system accounts, per targeted risk analysis 🟢 [PCI] |
| NIST AC-2 j | Organization-defined frequency 🟢 [NIST]; FedRAMP High: privileged quarterly, others annually 🟡 [FedRAMP] |
| SOC 2, ISO 27001 | None prescribed; set in policy and follow it 🟢 [TSC] |

Quarterly is common practice for SOX-relevant systems, with the review completed
about 15 days after quarter-end. 🟡 [SD]

## 5. Remediation: the step that is skipped

PCI 7.2.4 requires that inappropriate access is addressed and management
acknowledges the access remains appropriate. 🟢 [PCI] Neither PCI nor SOC 2 gives a
number of days, so `--remediation-days` is required. Ten business days is a
common internal choice; the standard is whatever you wrote. 🔴

Confirm removals by re-running the export, not by closing the ticket. 🟡 [SD]
Keep both exports: before and after.

## 6. What auditors reject

1. A population that cannot be shown to be complete.
2. Self-review, or no reviewer recorded.
3. Revokes decided but still active at the next export.
4. Lines left undecided at campaign close.
5. Sign-off without any record of what was checked.

## Sources

- [AS1105] PCAOB AS 1105, *Audit Evidence*, paragraph .10. https://pcaobus.org/oversight/standards/auditing-standards/details/AS1105
- [SAPA11] PCAOB Staff Audit Practice Alert No. 11, *Considerations for Audits of Internal Control over Financial Reporting* (October 2013). https://pcaobus.org/Standards/QandA/10-24-2013_SAPA_11.pdf
- [PCI] PCI Security Standards Council, *PCI DSS v4.0.1*, Requirements 7.2.4, 7.2.5.1. https://www.pcisecuritystandards.org/document_library/
- [NIST] NIST SP 800-53 Rev. 5, AC-2 j, AC-5. https://csrc.nist.gov/pubs/sp/800/53/r5/upd1/final
- [FedRAMP] FedRAMP Rev. 5 baselines. https://www.fedramp.gov/documents-templates/
- [TSC] AICPA, *2017 Trust Services Criteria* (revised points of focus, 2022), CC6.2–CC6.3. https://www.aicpa-cima.com/resources/download/2017-trust-services-criteria-with-revised-points-of-focus-2022
- [SD] Schneider Downs, "How can you understand and meet auditor expectations on complete user access reviews?" (practitioner). https://schneiderdowns.com/?p=62986

## references/control_crosswalk.md (inlined)

# Control crosswalk

How each finding code maps to controls, and where the mapping is a judgment call.
`control_evidence_mapper.py` uses exactly this table.

Confidence key: 🟢 read in the primary source · 🟡 secondary source, or title only · 🔴 our mapping judgment.

## Finding → controls

| Finding | ISO 27001:2022 | SOC 2 | NIST 800-53 r5 | PCI DSS 4.0.1 | Other |
|---|---|---|---|---|---|
| LEAVER_ENABLED, LEAVER_USED_AFTER_EXIT | A.5.18, A.6.5 | CC6.2 | AC-2 | 8.2.5 | HIPAA 164.308(a)(3)(ii)(C) |
| ORPHAN_ACCOUNT | A.5.16, A.5.18 | CC6.2 | AC-2(3) | 7.2.4 | |
| SERVICE_OWNER_MISSING | A.5.16 | CC6.2 | AC-2 | 7.2.5.1 | |
| MOVER_NOT_REVIEWED | A.5.18, A.6.5 | CC6.3 | AC-2 | | |
| PRIVILEGED_REVIEW_OVERDUE | A.8.2, A.5.18 | CC6.3 | AC-2 | 7.2.4 | |
| INACTIVE | A.5.18 | | AC-2(3) | 8.2.6 | |
| POPULATION_GAP | A.5.18 | CC6.2 | AC-2 | 7.2.4 | PCAOB AS 1105.10 |
| UNDECIDED, NO_REVIEWER, LATE_DECISION | A.5.18 | CC6.3 | AC-2 | 7.2.4 | |
| SELF_REVIEW | A.5.3 | CC6.3 | AC-5 | | |
| REVOKE_NOT_REMOVED, REVOKE_PENDING | A.5.18 | CC6.2, CC6.3 | AC-2 | 7.2.4 | |
| RUBBER_STAMP | A.5.18 | CC6.3 | | 7.2.4 | |

ISO references are 🟡: Annex A titles are public, the requirement text is not.
SOC 2, NIST, PCI and HIPAA rows are 🟢 against the requirement text. Which
finding lands on which control is 🔴: an auditor may map ORPHAN_ACCOUNT to CC6.3
instead of CC6.2, or treat INACTIVE as a CC6.2 removal failure. The mapper
reports both the code and the control so the reader can re-map.

## Controls these scripts do not test

| Control | Why not |
|---|---|
| ISO A.5.15, SOC 2 CC6.1 | Policy and architecture; no export shows them. Reported as NOT_COVERED. |
| SOC 2 CC6.2, joiner half | Approval before provisioning lives in tickets. Sample tickets against `created` dates. |
| MFA, password rules (PCI 8.3, 8.4) | Authentication configuration, not account lifecycle. |
| Logging of privileged actions | Monitoring, not lifecycle. |

## Why there is no PASS

Finding nothing in one export on one date is evidence about that date. Operating
effectiveness over a period is an auditor's conclusion, drawn from samples across
it. The mapper's best status is NO_EXCEPTIONS, and PARTLY_TESTED when one input
was missing. 🔴

## SOX and information produced by the entity

For SOX, the user access review is usually an ITGC, and the export it ran on is
IPE. AS 1105.10 asks for its completeness and accuracy to be tested, or the
controls over it. 🟢 [AS1105] Pass `--framework sox` to see AS 1105.10 in the map;
it is tested by the campaign's population check only.

## Sources

- [ISO] ISO/IEC 27001:2022 Annex A, controls 5.3, 5.15, 5.16, 5.18, 6.5, 8.2. https://www.iso.org/standard/27001
- [TSC] AICPA, *2017 Trust Services Criteria* (revised points of focus, 2022), CC6.1–CC6.3. https://www.aicpa-cima.com/resources/download/2017-trust-services-criteria-with-revised-points-of-focus-2022
- [NIST] NIST SP 800-53 Rev. 5, AC-2, AC-2(3), AC-5. https://csrc.nist.gov/pubs/sp/800/53/r5/upd1/final
- [PCI] PCI DSS v4.0.1, Requirements 7.2.4, 7.2.5.1, 8.2.5, 8.2.6. https://www.pcisecuritystandards.org/document_library/
- [HIPAA] 45 CFR 164.308(a)(3)(ii)(C). https://www.ecfr.gov/current/title-45/subtitle-A/subchapter-C/part-164/subpart-C/section-164.308
- [AS1105] PCAOB AS 1105, paragraph .10. https://pcaobus.org/oversight/standards/auditing-standards/details/AS1105
- [SAPA11] PCAOB Staff Audit Practice Alert No. 11 (2013). https://pcaobus.org/Standards/QandA/10-24-2013_SAPA_11.pdf

## references/joiner_mover_leaver_standards.md (inlined)

# Joiner, mover, leaver: what the frameworks require

What each framework says about granting, changing and removing access, and which
numbers are the standard's and which are yours to set.

Confidence key: 🟢 read in the primary source · 🟡 secondary or practitioner source · 🔴 recommendation.

## 1. Leavers: the control auditors test first

| Framework | Requirement | Number given? |
|---|---|---|
| PCI DSS v4.0.1 8.2.5 | "Access for terminated users is immediately revoked." 🟢 [PCI] | "Immediately"; no hours |
| AICPA TSC CC6.2 | "user system credentials are removed when user access is no longer authorized" 🟢 [TSC] | None; your policy |
| NIST SP 800-53 Rev 5 AC-2 | Notify account managers and disable accounts when users are terminated or transferred, within an organization-defined period 🟢 [NIST] | ODP; FedRAMP High uses 8 hours 🟡 [FedRAMP] |
| HIPAA 45 CFR 164.308(a)(3)(ii)(C) | "Implement procedures for terminating access to electronic protected health information when the employment of a workforce member ends" 🟢 [HIPAA] | None; addressable, so document what you do instead if you do not implement it as written |
| ISO/IEC 27001:2022 A.6.5, A.5.18 | Responsibilities after termination or change of employment; access rights removed on exit 🟡 [ISO] (titles only; text is in the licensed standard) | None |

`access_diff.py` defaults `--leaver-grace-days` to 0 because the strictest common
reading is "immediately". Set it to your written policy, never higher. 🔴

**Login after exit is the finding that ends audits.** An enabled account is a gap;
a login after the termination date is evidence the gap was used. Both block,
and the second needs a security review of what that session did. 🔴

## 2. Inactive and orphaned accounts

- PCI DSS 8.2.6: "Inactive user accounts are removed or disabled within 90 days of inactivity." 🟢 [PCI]
- NIST AC-2(3): disable accounts within an organization-defined period when they have expired, are no longer associated with a user or individual, are in violation of policy, or have been inactive for an organization-defined period. 🟢 [NIST]

The 90 in PCI is the only published number. That is why `--inactive-days` is
required and the error message cites 8.2.6 rather than defaulting to it: an
organization outside PCI scope may choose 30 or 180, and must write that down. 🔴

An orphan is an account that matches nobody on the roster. It is AC-2(3)(b)
in NIST terms. A privileged orphan blocks; a standard one is HIGH because
contractors and external users are often legitimately absent from the HR
roster. Feed their register in as roster rows rather than lowering the severity. 🔴

## 3. Service and system accounts

PCI DSS 7.2.5 and 7.2.5.1 cover application and system accounts, reviewed at the
frequency your targeted risk analysis sets (12.3.1). 🟢 [PCI] The test that fails
most often is earlier than the review: the account has no named human owner, so
nobody can be asked to review it. `SERVICE_OWNER_MISSING` checks that. 🔴

## 4. Joiners

CC6.2 requires that the entity registers and authorizes new users "prior to issuing
system credentials and granting system access". 🟢 [TSC] These scripts cannot
test that: approval evidence lives in the ticketing system, not the account
export. The mapper reports CC6.2 as tested only for removal. Sample joiner
tickets against creation dates separately. 🔴

## 5. Movers

CC6.3 requires access to be authorized, modified or removed based on roles and
responsibilities, "considering the concepts of least privilege and segregation of
duties". 🟢 [TSC] The common failure is accumulation: a mover gets the new role's
access and keeps the old one. `MOVER_NOT_REVIEWED` flags an enabled account whose
last review is older than the person's role change. 🔴

## 6. Privileged access

ISO 27001 A.8.2 (privileged access rights) and NIST AC-2 expect more frequent
review for privileged accounts. FedRAMP's High baseline values are quarterly for
privileged and annually for non-privileged. 🟡 [FedRAMP] Your cadence is
`--privileged-review-days`. If you leave it out, the report says privileged review
age was not checked. It does not assume a period.

## Sources

- [TSC] AICPA, *2017 Trust Services Criteria for Security, Availability, Processing Integrity, Confidentiality, and Privacy* (revised points of focus, 2022), CC6.1–CC6.3. https://www.aicpa-cima.com/resources/download/2017-trust-services-criteria-with-revised-points-of-focus-2022
- [PCI] PCI Security Standards Council, *PCI DSS v4.0.1* (June 2024), Requirements 7.2.4, 7.2.5, 7.2.5.1, 8.2.5, 8.2.6, 12.3.1. https://www.pcisecuritystandards.org/document_library/
- [NIST] NIST SP 800-53 Rev. 5, *Security and Privacy Controls for Information Systems and Organizations*, AC-2, AC-2(3), AC-5. https://csrc.nist.gov/pubs/sp/800/53/r5/upd1/final
- [FedRAMP] FedRAMP Rev. 5 baselines, AC-2 parameter values. https://www.fedramp.gov/documents-templates/
- [HIPAA] 45 CFR 164.308(a)(3)(ii)(C), Security Rule administrative safeguards. https://www.ecfr.gov/current/title-45/subtitle-A/subchapter-C/part-164/subpart-C/section-164.308
- [ISO] ISO/IEC 27001:2022, Annex A controls 5.15, 5.16, 5.18, 6.5, 8.2 (titles only; verify text in a licensed copy). https://www.iso.org/standard/27001
- [SD] Schneider Downs, "How can you understand and meet auditor expectations on complete user access reviews?" (practitioner). https://schneiderdowns.com/?p=62986

## assets/access_review_signoff.md (inlined)

# Access review sign-off

One sheet per system per campaign. Attach the `--output json` results of
`access_review_campaign.py` and `control_evidence_mapper.py`.

| Field | Value |
|---|---|
| System / application | |
| Campaign period and close date | |
| Export used (report or query name) | |
| Export pulled by, and when | |
| Rows in export / rows in source system's own count | / |
| Lines in campaign | |
| Script verdict | COMPLETE / COMPLETE_WITH_FINDINGS / INCOMPLETE |
| Remediation window (policy) | ___ days |

## Population (AS 1105.10)

- How was the export's completeness checked? (row count tie-out, second source, control over the report)
- Accounts excluded from the campaign, and why (must be none, or each justified):

## Revokes and modifications

| Account | Decision | Decided | Removed | Re-export confirming removal (file, date) |
|---|---|---|---|---|
| | revoke / modify | | | |

## Reviewers

A signature alone is not evidence of review. Each reviewer records what they checked.

| Reviewer | Lines | Keep / revoke / modify | What I compared each line against | Date |
|---|---|---|---|---|
| | | / / | (role description, ticket, manager confirmation) | |

No reviewer may appear as the user on a line they decided.

## Exceptions open at sign-off

| Finding | Account | Owner | Due | Compensating step |
|---|---|---|---|---|
| | | | | |

## Approval

- System owner: ________ Date: ________
- Conclusion: ☐ complete ☐ complete with exceptions listed above ☐ returned (reason): ________

## assets/accounts.example.csv (inlined)

```csv
system,account_id,email,employee_id,account_type,enabled,privileged,last_login,created,owner_email,last_reviewed
okta,u-100,ana.ruiz@example.com,E100,human,true,false,2026-10-29,2024-02-01,,2026-07-15
okta,u-101,ben.okafor@example.com,E101,human,true,false,2026-09-29,2023-05-10,,2026-07-15
aws,arn-102,cara.lind@example.com,E102,human,true,true,2026-10-30,2025-01-12,,2026-08-01
aws,arn-103,dev.shah@example.com,E103,human,false,true,2026-10-24,2024-11-03,,2026-08-01
github,gh-ghost,old.contractor@example.com,,human,true,false,2026-05-02,2025-03-01,,2026-07-15
aws,svc-backup,,,service,true,true,2026-10-31,2023-01-01,ben.okafor@example.com,2026-01-10
okta,u-104,lee.chan@example.com,E104,human,true,true,2026-10-31,2022-06-01,,2026-09-01
```

## assets/campaign.example.csv (inlined)

```csv
system,account_id,user_email,reviewer_email,decision,decided_at,removed_at,privileged
okta,u-100,ana.ruiz@example.com,lee.chan@example.com,keep,2026-10-10T09:00:00,,false
okta,u-101,ben.okafor@example.com,lee.chan@example.com,revoke,2026-10-10T09:01:00,,false
aws,arn-102,cara.lind@example.com,cara.lind@example.com,keep,2026-10-11T14:20:00,,true
github,gh-ghost,old.contractor@example.com,lee.chan@example.com,,,,false
okta,u-104,lee.chan@example.com,mia.berg@example.com,keep,2026-10-12T10:00:00,,true
aws,arn-103,dev.shah@example.com,lee.chan@example.com,modify,2026-10-28T16:00:00,,true
```

## assets/hr_roster.example.csv (inlined)

```csv
employee_id,email,name,status,termination_date,role_changed_date,manager_email
E100,ana.ruiz@example.com,Ana Ruiz,active,,,lee.chan@example.com
E101,ben.okafor@example.com,Ben Okafor,terminated,2026-09-30,,lee.chan@example.com
E102,cara.lind@example.com,Cara Lind,active,,2026-10-01,lee.chan@example.com
E103,dev.shah@example.com,Dev Shah,terminated,2026-10-20,,lee.chan@example.com
E104,lee.chan@example.com,Lee Chan,active,,,
```

## scripts/access_diff.py (inlined — save as access_diff.py to run)

```python
#!/usr/bin/env python3
"""Diff an HR roster against an account export and find the access that should not exist.

An access review that starts from the account list asks "is this access
appropriate?" for accounts nobody can explain. This script starts from the
people: who has left, who changed role, which accounts belong to nobody, and
which privileged accounts nobody has looked at. Those are the samples an
auditor pulls first (ISO/IEC 27001:2022 A.5.18 and A.6.5, SOC 2 CC6.2 and
CC6.3, NIST SP 800-53 Rev. 5 AC-2, PCI DSS v4.0.1 8.2.5 and 8.2.6).

Findings
  LEAVER_ENABLED            terminated in HR, account still enabled after the grace period  BLOCKER
  LEAVER_USED_AFTER_EXIT    a login after the termination date (treat as a possible incident) BLOCKER
  ORPHAN_ACCOUNT            enabled human account that matches nobody in HR    BLOCKER if privileged, else HIGH
  SERVICE_OWNER_MISSING     enabled service account with no owner, or an owner who is not active
                                                                               BLOCKER if privileged, else HIGH
  MOVER_NOT_REVIEWED        role changed after the account's last review       HIGH
  PRIVILEGED_REVIEW_OVERDUE privileged account not reviewed within --privileged-review-days  HIGH
  INACTIVE                  enabled, no activity within --inactive-days        MEDIUM

Thresholds are policy. --inactive-days has no default because the right value
is yours (PCI DSS 8.2.6 uses 90; NIST AC-2(3) leaves it organization-defined).
The leaver grace period defaults to 0 days: PCI DSS 8.2.5 says "immediately".

Roster CSV columns:   employee_id, email, name, status (active|terminated|leave),
                      termination_date, role_changed_date (optional), manager_email (optional)
Accounts CSV columns: system, account_id, email, employee_id (optional),
                      account_type (human|service), enabled (true|false),
                      privileged (true|false), last_login, created, owner_email,
                      last_reviewed
Dates are YYYY-MM-DD; a datetime is truncated to its date. Accounts are joined
to people on employee_id when both sides have it, otherwise on email
(case-insensitive).

Deterministic, stdlib only, no network. Not an identity system: it reads
exports you produce, so the result is only as complete as those exports, and
an auditor will test that (PCAOB AS 1105.10). Keep the exports and the
parameters used to pull them.

Exit codes:
    0  CLEAN
    2  FINDINGS (no blockers)
    3  invalid input
    4  BLOCKED (at least one BLOCKER)
"""

import argparse
import csv
import datetime as dt
import io
import json
import sys

CONTROLS = {
    "LEAVER_ENABLED": ["ISO27001:A.5.18", "ISO27001:A.6.5", "SOC2:CC6.2", "NIST:AC-2", "PCI:8.2.5", "HIPAA:164.308(a)(3)(ii)(C)"],
    "LEAVER_USED_AFTER_EXIT": ["ISO27001:A.5.18", "ISO27001:A.6.5", "SOC2:CC6.2", "NIST:AC-2", "PCI:8.2.5", "HIPAA:164.308(a)(3)(ii)(C)"],
    "ORPHAN_ACCOUNT": ["ISO27001:A.5.16", "ISO27001:A.5.18", "SOC2:CC6.2", "NIST:AC-2(3)", "PCI:7.2.4"],
    "SERVICE_OWNER_MISSING": ["ISO27001:A.5.16", "SOC2:CC6.2", "NIST:AC-2", "PCI:7.2.5.1"],
    "MOVER_NOT_REVIEWED": ["ISO27001:A.5.18", "ISO27001:A.6.5", "SOC2:CC6.3", "NIST:AC-2"],
    "PRIVILEGED_REVIEW_OVERDUE": ["ISO27001:A.8.2", "ISO27001:A.5.18", "SOC2:CC6.3", "NIST:AC-2", "PCI:7.2.4"],
    "INACTIVE": ["ISO27001:A.5.18", "NIST:AC-2(3)", "PCI:8.2.6"],
}
ACTION = {
    "LEAVER_ENABLED": "Disable now; confirm by re-exporting the account list and keep both exports.",
    "LEAVER_USED_AFTER_EXIT": "Disable now and open a security incident: someone used a leaver's account after exit.",
    "ORPHAN_ACCOUNT": "Find the owner or disable it; an account nobody claims is nobody's to review.",
    "SERVICE_OWNER_MISSING": "Assign an active owner or disable it; rotate its credentials if the owner left.",
    "MOVER_NOT_REVIEWED": "Review this account against the new role and remove what the old role needed.",
    "PRIVILEGED_REVIEW_OVERDUE": "Review this privileged account now and record who reviewed it and when.",
    "INACTIVE": "Disable it, or record why an unused account must stay enabled.",
}
SEVERITY_ORDER = {"BLOCKER": 0, "HIGH": 1, "MEDIUM": 2}

SAMPLE_ROSTER = """employee_id,email,name,status,termination_date,role_changed_date,manager_email
E100,ana.ruiz@example.com,Ana Ruiz,active,,,lee.chan@example.com
E101,ben.okafor@example.com,Ben Okafor,terminated,2026-09-30,,lee.chan@example.com
E102,cara.lind@example.com,Cara Lind,active,,2026-10-01,lee.chan@example.com
E103,dev.shah@example.com,Dev Shah,terminated,2026-10-20,,lee.chan@example.com
E104,lee.chan@example.com,Lee Chan,active,,,
"""
SAMPLE_ACCOUNTS = """system,account_id,email,employee_id,account_type,enabled,privileged,last_login,created,owner_email,last_reviewed
okta,u-100,ana.ruiz@example.com,E100,human,true,false,2026-10-29,2024-02-01,,2026-07-15
okta,u-101,ben.okafor@example.com,E101,human,true,false,2026-09-29,2023-05-10,,2026-07-15
aws,arn-102,cara.lind@example.com,E102,human,true,true,2026-10-30,2025-01-12,,2026-08-01
aws,arn-103,dev.shah@example.com,E103,human,false,true,2026-10-24,2024-11-03,,2026-08-01
github,gh-ghost,old.contractor@example.com,,human,true,false,2026-05-02,2025-03-01,,2026-07-15
aws,svc-backup,,,service,true,true,2026-10-31,2023-01-01,ben.okafor@example.com,2026-01-10
okta,u-104,lee.chan@example.com,E104,human,true,true,2026-10-31,2022-06-01,,2026-09-01
"""
SAMPLE_ARGS = {"as_of": "2026-10-31", "inactive_days": 90, "privileged_review_days": 90}


def _fail(message):
    print(f"error: {message}", file=sys.stderr)
    sys.exit(3)


def _date(value, field, where):
    value = (value or "").strip()
    if not value:
        return None
    try:
        return dt.date.fromisoformat(value[:10])
    except ValueError:
        _fail(f"{where}: {field} '{value}' is not a YYYY-MM-DD date")


def _bool(value):
    return (value or "").strip().lower() in ("true", "yes", "y", "1")


def _read(text, required, label):
    reader = csv.DictReader(io.StringIO(text))
    if not reader.fieldnames:
        _fail(f"{label}: empty file or missing header row")
    header = {h.strip().lower() for h in reader.fieldnames}
    missing = [c for c in required if c not in header]
    if missing:
        _fail(f"{label}: missing column(s) {', '.join(missing)}")
    return [{(k or "").strip().lower(): (v or "").strip() for k, v in row.items()} for row in reader]


def load_roster(text):
    rows = _read(text, ["employee_id", "email", "status"], "roster")
    people, by_id, by_email, quality = [], {}, {}, []
    for n, r in enumerate(rows, start=2):
        where = f"roster line {n}"
        status = r["status"].lower()
        if status not in ("active", "terminated", "leave"):
            _fail(f"{where}: status '{r['status']}' must be active, terminated or leave")
        p = {"employee_id": r["employee_id"], "email": r["email"].lower(), "name": r.get("name", ""),
             "status": status, "terminated": _date(r.get("termination_date"), "termination_date", where),
             "role_changed": _date(r.get("role_changed_date"), "role_changed_date", where)}
        if status == "terminated" and not p["terminated"]:
            _fail(f"{where}: terminated without a termination_date")
        for key, index in (("employee_id", by_id), ("email", by_email)):
            if p[key]:
                if p[key] in index:
                    quality.append(f"duplicate {key} '{p[key]}' in roster (lines with the same person cannot both be right)")
                index[p[key]] = p
        people.append(p)
    return people, by_id, by_email, quality


def load_accounts(text):
    rows = _read(text, ["system", "account_id", "enabled"], "accounts")
    accounts = []
    for n, r in enumerate(rows, start=2):
        where = f"accounts line {n}"
        kind = (r.get("account_type") or "human").lower()
        if kind not in ("human", "service"):
            _fail(f"{where}: account_type '{kind}' must be human or service")
        accounts.append({
            "system": r["system"], "account_id": r["account_id"], "email": r.get("email", "").lower(),
            "employee_id": r.get("employee_id", ""), "type": kind, "enabled": _bool(r["enabled"]),
            "privileged": _bool(r.get("privileged")), "owner": r.get("owner_email", "").lower(),
            "last_login": _date(r.get("last_login"), "last_login", where),
            "created": _date(r.get("created"), "created", where),
            "last_reviewed": _date(r.get("last_reviewed"), "last_reviewed", where),
        })
    return accounts


def match(account, by_id, by_email):
    if account["employee_id"] and account["employee_id"] in by_id:
        return by_id[account["employee_id"]]
    if account["email"] and account["email"] in by_email:
        return by_email[account["email"]]
    return None


def analyse(roster_text, accounts_text, as_of, inactive_days, grace_days=0, privileged_review_days=None):
    people, by_id, by_email, quality = load_roster(roster_text)
    accounts = load_accounts(accounts_text)
    findings = []

    def add(code, severity, acct, detail, person=None):
        findings.append({"code": code, "severity": severity, "system": acct["system"],
                         "account_id": acct["account_id"], "user": acct["email"] or acct["owner"] or "",
                         "privileged": acct["privileged"], "detail": detail, "action": ACTION[code],
                         "controls": CONTROLS[code], "person": person["employee_id"] if person else ""})

    unmatchable = 0
    for a in accounts:
        person = match(a, by_id, by_email) if a["type"] == "human" else None
        if a["type"] == "human" and not a["email"] and not a["employee_id"]:
            unmatchable += 1
        if person and person["status"] == "terminated":
            exit_day = person["terminated"]
            if a["last_login"] and a["last_login"] > exit_day:
                add("LEAVER_USED_AFTER_EXIT", "BLOCKER", a,
                    f"terminated {exit_day}, last login {a['last_login']}", person)
            if a["enabled"] and (as_of - exit_day).days > grace_days:
                add("LEAVER_ENABLED", "BLOCKER", a,
                    f"terminated {exit_day}, still enabled {(as_of - exit_day).days} days later (grace {grace_days})", person)
        if not a["enabled"]:
            continue
        if a["type"] == "human" and person is None:
            add("ORPHAN_ACCOUNT", "BLOCKER" if a["privileged"] else "HIGH", a,
                "no HR record matches this account" + (" (privileged)" if a["privileged"] else ""))
        if a["type"] == "service":
            owner = by_email.get(a["owner"]) if a["owner"] else None
            if not a["owner"]:
                why = "no owner recorded"
            elif owner is None:
                why = f"owner {a['owner']} is not in HR"
            elif owner["status"] != "active":
                why = f"owner {a['owner']} is {owner['status']}"
            else:
                why = None
            if why:
                add("SERVICE_OWNER_MISSING", "BLOCKER" if a["privileged"] else "HIGH", a, why)
        if person and person["status"] != "terminated" and person["role_changed"]:
            if not a["last_reviewed"] or a["last_reviewed"] < person["role_changed"]:
                add("MOVER_NOT_REVIEWED", "HIGH", a,
                    f"role changed {person['role_changed']}, last review {a['last_reviewed'] or 'never'}", person)
        if a["privileged"] and privileged_review_days is not None:
            if not a["last_reviewed"] or (as_of - a["last_reviewed"]).days > privileged_review_days:
                add("PRIVILEGED_REVIEW_OVERDUE", "HIGH", a,
                    f"last review {a['last_reviewed'] or 'never'}, policy {privileged_review_days} days", person)
        last_activity = a["last_login"] or a["created"]
        if last_activity and (as_of - last_activity).days > inactive_days:
            what = "last login" if a["last_login"] else "never logged in; created"
            add("INACTIVE", "MEDIUM", a, f"{what} {last_activity}, {(as_of - last_activity).days} days ago (policy {inactive_days})", person)
        if not last_activity:
            quality.append(f"{a['system']}/{a['account_id']}: no last_login or created date, inactivity not checked")

    if unmatchable:
        quality.append(f"{unmatchable} human account(s) carry neither email nor employee_id and cannot be matched")
    findings.sort(key=lambda f: (SEVERITY_ORDER[f["severity"]], f["code"], f["system"], f["account_id"]))
    counts = {s: sum(f["severity"] == s for f in findings) for s in SEVERITY_ORDER}
    verdict = "BLOCKED" if counts["BLOCKER"] else "FINDINGS" if findings else "CLEAN"
    return {
        "verdict": verdict, "as_of": as_of.isoformat(),
        "policy": {"inactive_days": inactive_days, "leaver_grace_days": grace_days,
                   "privileged_review_days": privileged_review_days},
        "population": {"people": len(people), "accounts": len(accounts),
                       "enabled": sum(a["enabled"] for a in accounts),
                       "privileged_enabled": sum(a["enabled"] and a["privileged"] for a in accounts)},
        "counts": counts, "findings": findings, "data_quality": quality,
        "not_checked": [] if privileged_review_days is not None else
        ["privileged review age (pass --privileged-review-days to check it)"],
    }


def render(report):
    out = [f"ACCESS DIFF  {report['verdict']}  as of {report['as_of']}",
           f"People {report['population']['people']} · accounts {report['population']['accounts']} "
           f"({report['population']['enabled']} enabled, {report['population']['privileged_enabled']} privileged)",
           f"Policy: inactive > {report['policy']['inactive_days']} days · leaver grace {report['policy']['leaver_grace_days']} days"
           + (f" · privileged review every {report['policy']['privileged_review_days']} days"
              if report['policy']['privileged_review_days'] is not None else ""),
           f"Findings: {report['counts']['BLOCKER']} blocker · {report['counts']['HIGH']} high · {report['counts']['MEDIUM']} medium", ""]
    for f in report["findings"]:
        out.append(f"{f['severity']:<7} {f['code']:<26} {f['system']}/{f['account_id']}  {f['user']}")
        out.append(f"        {f['detail']}")
        out.append(f"        → {f['action']}  [{', '.join(f['controls'])}]")
    for q in report["data_quality"]:
        out.append(f"DATA    {q}")
    for n in report["not_checked"]:
        out.append(f"NOT CHECKED  {n}")
    out.append("")
    out.append("Keep both exports and the parameters used to pull them: the result is only as complete as they are.")
    return "\n".join(out)


def main():
    p = argparse.ArgumentParser(description="Diff an HR roster against an account export: leavers, orphans, unowned service accounts, movers, stale privileged access, inactivity.")
    p.add_argument("--roster", help="HR roster CSV")
    p.add_argument("--accounts", help="account export CSV (one or many systems)")
    p.add_argument("--as-of", help="review date YYYY-MM-DD (default: today)")
    p.add_argument("--inactive-days", type=int, help="POLICY: days without activity before an enabled account is flagged (no default)")
    p.add_argument("--leaver-grace-days", type=int, default=0, help="POLICY: days after termination before an enabled leaver blocks (default 0)")
    p.add_argument("--privileged-review-days", type=int, help="POLICY: maximum days since a privileged account was last reviewed")
    p.add_argument("--sample", action="store_true", help="run on an embedded sample roster and account export")
    p.add_argument("--output", choices=["text", "json"], default="text")
    a = p.parse_args()
    if a.sample:
        roster, accounts = SAMPLE_ROSTER, SAMPLE_ACCOUNTS
        as_of = dt.date.fromisoformat(SAMPLE_ARGS["as_of"])
        inactive, review = SAMPLE_ARGS["inactive_days"], SAMPLE_ARGS["privileged_review_days"]
    else:
        if not (a.roster and a.accounts):
            _fail("give --roster and --accounts, or --sample")
        if a.inactive_days is None:
            _fail("--inactive-days is required: it is your policy, not a standard (PCI DSS 8.2.6 uses 90)")
        try:
            with open(a.roster, encoding="utf-8-sig") as fh:
                roster = fh.read()
            with open(a.accounts, encoding="utf-8-sig") as fh:
                accounts = fh.read()
        except OSError as exc:
            _fail(str(exc))
        try:
            as_of = dt.date.fromisoformat(a.as_of) if a.as_of else dt.date.today()
        except ValueError:
            _fail(f"--as-of '{a.as_of}' is not a YYYY-MM-DD date")
        inactive, review = a.inactive_days, a.privileged_review_days
    for name, value in (("inactive-days", inactive), ("leaver-grace-days", a.leaver_grace_days), ("privileged-review-days", review)):
        if value is not None and value < 0:
            _fail(f"--{name} must be 0 or more")
    report = analyse(roster, accounts, as_of, inactive, a.leaver_grace_days, review)
    print(json.dumps(report, indent=2) if a.output == "json" else render(report))
    return {"CLEAN": 0, "FINDINGS": 2, "BLOCKED": 4}[report["verdict"]]


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/access_review_campaign.py (inlined — save as access_review_campaign.py to run)

```python
#!/usr/bin/env python3
"""Check a periodic access-review campaign the way an auditor will test it.

A finished campaign is not "every line has a tick". The test is whether the
review covered the whole population, whether the right people decided, whether
anything was decided at all, and whether every revoke actually happened. This
script checks the campaign's decision file against those four questions and,
when given the account export the campaign was built from, against the
population itself.

Findings
  POPULATION_GAP        an enabled account in the export is missing from the campaign   BLOCKER
  NOT_IN_POPULATION     a campaign line matches no account in the export (wrong export?) HIGH
  UNDECIDED             no decision recorded                                             BLOCKER
  SELF_REVIEW           the reviewer is the account's own user                           BLOCKER
  REVOKE_NOT_REMOVED    revoke/modify decided, no removal recorded past --remediation-days BLOCKER
  REVOKE_PENDING        revoke/modify decided, removal still inside the remediation window HIGH
  LATE_DECISION         decided after --close-date                                       HIGH
  NO_REVIEWER           decision recorded with no reviewer named                         BLOCKER
  RUBBER_STAMP          a reviewer kept every line of a large batch at machine speed     HIGH (a signal, not proof)

Rubber-stamp signal: a reviewer with at least --rubber-min decisions (default 20),
every one "keep", and a median gap between consecutive decisions of at most
--rubber-seconds (default 10). It needs decided_at with a time of day; it says
nothing about whether the reviewer was right, only that the evidence of
review is thin.

Decisions CSV columns: system, account_id, user_email, reviewer_email, decision
(keep|revoke|modify, blank = undecided), decided_at (ISO date or datetime),
removed_at (date the revoke/modify was carried out), privileged (true|false).
Population CSV: the access_diff.py accounts format (system, account_id, enabled, ...).

The remediation window is policy and has no default. "Any inappropriate access
is addressed" (PCI DSS v4.0.1 7.2.4) does not give a number; yours should.

Deterministic, stdlib only, no network.

Exit codes:
    0  COMPLETE
    2  COMPLETE_WITH_FINDINGS (no blockers)
    3  invalid input
    4  INCOMPLETE (at least one BLOCKER)
"""

import argparse
import csv
import datetime as dt
import io
import json
import statistics
import sys

CONTROLS = {
    "POPULATION_GAP": ["ISO27001:A.5.18", "SOC2:CC6.2", "NIST:AC-2", "PCI:7.2.4", "PCAOB:AS1105.10"],
    "NOT_IN_POPULATION": ["SOC2:CC6.2", "PCAOB:AS1105.10"],
    "UNDECIDED": ["ISO27001:A.5.18", "SOC2:CC6.3", "NIST:AC-2", "PCI:7.2.4"],
    "SELF_REVIEW": ["ISO27001:A.5.3", "SOC2:CC6.3", "NIST:AC-5"],
    "NO_REVIEWER": ["ISO27001:A.5.18", "SOC2:CC6.3", "NIST:AC-2", "PCI:7.2.4"],
    "REVOKE_NOT_REMOVED": ["ISO27001:A.5.18", "SOC2:CC6.2", "SOC2:CC6.3", "NIST:AC-2", "PCI:7.2.4"],
    "REVOKE_PENDING": ["ISO27001:A.5.18", "SOC2:CC6.2", "SOC2:CC6.3", "NIST:AC-2", "PCI:7.2.4"],
    "LATE_DECISION": ["ISO27001:A.5.18", "SOC2:CC6.3", "NIST:AC-2", "PCI:7.2.4"],
    "RUBBER_STAMP": ["ISO27001:A.5.18", "SOC2:CC6.3", "PCI:7.2.4"],
}
ACTION = {
    "POPULATION_GAP": "Add it to the campaign and get a decision; a review that skips accounts did not review the population.",
    "NOT_IN_POPULATION": "Check which export the campaign was built from; the two must be the same pull.",
    "UNDECIDED": "Get a decision from the reviewer or escalate to their manager.",
    "SELF_REVIEW": "Reassign to the user's manager or the system owner and re-decide.",
    "NO_REVIEWER": "Record who decided; an anonymous decision is not evidence of review.",
    "REVOKE_NOT_REMOVED": "Remove the access, then re-export to prove it is gone.",
    "REVOKE_PENDING": "Track it to removal before the window closes.",
    "LATE_DECISION": "Record why it was late; repeated lateness means the campaign window is too short or unowned.",
    "RUBBER_STAMP": "Ask the reviewer to re-review a sample and record what they checked for each line.",
}
SEVERITY_ORDER = {"BLOCKER": 0, "HIGH": 1}

SAMPLE_DECISIONS = """system,account_id,user_email,reviewer_email,decision,decided_at,removed_at,privileged
okta,u-100,ana.ruiz@example.com,lee.chan@example.com,keep,2026-10-10T09:00:00,,false
okta,u-101,ben.okafor@example.com,lee.chan@example.com,revoke,2026-10-10T09:01:00,,false
aws,arn-102,cara.lind@example.com,cara.lind@example.com,keep,2026-10-11T14:20:00,,true
github,gh-ghost,old.contractor@example.com,lee.chan@example.com,,,,false
okta,u-104,lee.chan@example.com,mia.berg@example.com,keep,2026-10-12T10:00:00,,true
aws,arn-103,dev.shah@example.com,lee.chan@example.com,modify,2026-10-28T16:00:00,,true
"""
SAMPLE_POPULATION = """system,account_id,email,employee_id,account_type,enabled,privileged,last_login,created,owner_email,last_reviewed
okta,u-100,ana.ruiz@example.com,E100,human,true,false,2026-10-29,2024-02-01,,2026-07-15
okta,u-101,ben.okafor@example.com,E101,human,true,false,2026-09-29,2023-05-10,,2026-07-15
aws,arn-102,cara.lind@example.com,E102,human,true,true,2026-10-30,2025-01-12,,2026-08-01
aws,arn-103,dev.shah@example.com,E103,human,false,true,2026-10-24,2024-11-03,,2026-08-01
github,gh-ghost,old.contractor@example.com,,human,true,false,2026-05-02,2025-03-01,,2026-07-15
aws,svc-backup,,,service,true,true,2026-10-31,2023-01-01,ben.okafor@example.com,2026-01-10
okta,u-104,lee.chan@example.com,E104,human,true,true,2026-10-31,2022-06-01,,2026-09-01
"""
SAMPLE_ARGS = {"as_of": "2026-10-31", "close_date": "2026-10-20", "remediation_days": 10}


def _fail(message):
    print(f"error: {message}", file=sys.stderr)
    sys.exit(3)


def _when(value, field, where):
    value = (value or "").strip()
    if not value:
        return None
    try:
        return dt.datetime.fromisoformat(value.replace("Z", "+00:00")).replace(tzinfo=None) if len(value) > 10 \
            else dt.datetime.combine(dt.date.fromisoformat(value), dt.time())
    except ValueError:
        _fail(f"{where}: {field} '{value}' is not an ISO date or datetime")


def _read(text, required, label):
    reader = csv.DictReader(io.StringIO(text))
    if not reader.fieldnames:
        _fail(f"{label}: empty file or missing header row")
    header = {h.strip().lower() for h in reader.fieldnames}
    missing = [c for c in required if c not in header]
    if missing:
        _fail(f"{label}: missing column(s) {', '.join(missing)}")
    return [{(k or "").strip().lower(): (v or "").strip() for k, v in row.items()} for row in reader]


def load_decisions(text):
    rows = _read(text, ["system", "account_id", "user_email", "reviewer_email", "decision"], "decisions")
    out = []
    for n, r in enumerate(rows, start=2):
        where = f"decisions line {n}"
        decision = r["decision"].lower()
        if decision not in ("", "keep", "revoke", "modify"):
            _fail(f"{where}: decision '{r['decision']}' must be keep, revoke, modify or blank")
        out.append({"system": r["system"], "account_id": r["account_id"], "user": r["user_email"].lower(),
                    "reviewer": r["reviewer_email"].lower(), "decision": decision,
                    "decided_at": _when(r.get("decided_at"), "decided_at", where),
                    "has_time": len(r.get("decided_at", "")) > 10,
                    "removed_at": _when(r.get("removed_at"), "removed_at", where),
                    "privileged": r.get("privileged", "").lower() in ("true", "yes", "y", "1")})
    return out


def analyse(decisions_text, as_of, remediation_days, close_date=None, population_text=None,
            rubber_min=20, rubber_seconds=10):
    items = load_decisions(decisions_text)
    findings, notes = [], []

    def add(code, severity, item, detail):
        findings.append({"code": code, "severity": severity, "system": item["system"], "account_id": item["account_id"],
                         "user": item.get("user", ""), "reviewer": item.get("reviewer", ""), "detail": detail,
                         "action": ACTION[code], "controls": CONTROLS[code]})

    keys = {(i["system"], i["account_id"]) for i in items}
    if population_text is not None:
        pop = _read(population_text, ["system", "account_id", "enabled"], "population")
        pop_keys = set()
        for r in pop:
            pop_keys.add((r["system"], r["account_id"]))
            if r["enabled"].lower() in ("true", "yes", "y", "1") and (r["system"], r["account_id"]) not in keys:
                add("POPULATION_GAP", "BLOCKER", {"system": r["system"], "account_id": r["account_id"],
                                                  "user": r.get("email", "").lower() or r.get("owner_email", "").lower()},
                    "enabled in the export, absent from the campaign")
        for i in items:
            if (i["system"], i["account_id"]) not in pop_keys:
                add("NOT_IN_POPULATION", "HIGH", i, "campaign line matches no account in the export")
    else:
        notes.append("population completeness not checked (pass --population with the export the campaign was built from)")

    for i in items:
        if not i["decision"]:
            add("UNDECIDED", "BLOCKER", i, "no decision recorded")
            continue
        if not i["reviewer"]:
            add("NO_REVIEWER", "BLOCKER", i, f"'{i['decision']}' recorded with no reviewer")
        elif i["user"] and i["reviewer"] == i["user"]:
            add("SELF_REVIEW", "BLOCKER", i, f"{i['reviewer']} reviewed their own access" + (" (privileged)" if i["privileged"] else ""))
        if close_date and i["decided_at"] and i["decided_at"].date() > close_date:
            add("LATE_DECISION", "HIGH", i, f"decided {i['decided_at'].date()}, campaign closed {close_date}")
        if i["decision"] in ("revoke", "modify") and not i["removed_at"]:
            if not i["decided_at"]:
                add("REVOKE_NOT_REMOVED", "BLOCKER", i, f"{i['decision']} with no decision date and no removal recorded")
            else:
                age = (as_of - i["decided_at"].date()).days
                if age > remediation_days:
                    add("REVOKE_NOT_REMOVED", "BLOCKER", i, f"{i['decision']} decided {age} days ago, no removal recorded (policy {remediation_days})")
                else:
                    add("REVOKE_PENDING", "HIGH", i, f"{i['decision']} decided {age} days ago, {remediation_days - age} day(s) left")

    by_reviewer = {}
    for i in items:
        if i["decision"] and i["reviewer"]:
            by_reviewer.setdefault(i["reviewer"], []).append(i)
    for reviewer, batch in sorted(by_reviewer.items()):
        if len(batch) < rubber_min or any(i["decision"] != "keep" for i in batch):
            continue
        times = sorted(i["decided_at"] for i in batch if i["decided_at"] and i["has_time"])
        if len(times) < rubber_min:
            notes.append(f"{reviewer}: {len(batch)} keeps, but decided_at has no time of day; rubber-stamp signal not checked")
            continue
        gap = statistics.median((b - a).total_seconds() for a, b in zip(times, times[1:]))
        if gap <= rubber_seconds:
            add("RUBBER_STAMP", "HIGH", {"system": "*", "account_id": f"{len(batch)} lines", "user": "", "reviewer": reviewer},
                f"{len(batch)} decisions, all keep, median {gap:.0f}s between decisions")

    findings.sort(key=lambda f: (SEVERITY_ORDER[f["severity"]], f["code"], f["system"], f["account_id"]))
    counts = {s: sum(f["severity"] == s for f in findings) for s in SEVERITY_ORDER}
    decided = sum(1 for i in items if i["decision"])
    verdict = "INCOMPLETE" if counts["BLOCKER"] else "COMPLETE_WITH_FINDINGS" if findings else "COMPLETE"
    return {
        "verdict": verdict, "as_of": as_of.isoformat(),
        "policy": {"remediation_days": remediation_days, "close_date": close_date.isoformat() if close_date else None,
                   "rubber_min": rubber_min, "rubber_seconds": rubber_seconds},
        "campaign": {"lines": len(items), "decided": decided,
                     "revoked_or_modified": sum(1 for i in items if i["decision"] in ("revoke", "modify")),
                     "reviewers": len(by_reviewer)},
        "counts": counts, "findings": findings, "notes": notes,
    }


def render(report):
    c = report["campaign"]
    out = [f"ACCESS REVIEW CAMPAIGN  {report['verdict']}  as of {report['as_of']}",
           f"Lines {c['lines']} · decided {c['decided']} · revoke/modify {c['revoked_or_modified']} · reviewers {c['reviewers']}",
           f"Policy: removal within {report['policy']['remediation_days']} days"
           + (f" · campaign closed {report['policy']['close_date']}" if report['policy']['close_date'] else ""),
           f"Findings: {report['counts']['BLOCKER']} blocker · {report['counts']['HIGH']} high", ""]
    for f in report["findings"]:
        who = f"user {f['user']}" if f["user"] else ""
        who += f"  reviewer {f['reviewer']}" if f["reviewer"] else ""
        out.append(f"{f['severity']:<7} {f['code']:<19} {f['system']}/{f['account_id']}  {who.strip()}")
        out.append(f"        {f['detail']}")
        out.append(f"        → {f['action']}  [{', '.join(f['controls'])}]")
    for n in report["notes"]:
        out.append(f"NOTE    {n}")
    return "\n".join(out)


def main():
    p = argparse.ArgumentParser(description="Check an access-review campaign: population completeness, decisions, self-review, removals, timeliness, rubber-stamping.")
    p.add_argument("--decisions", help="campaign decisions CSV")
    p.add_argument("--population", help="account export the campaign was built from (access_diff.py accounts format)")
    p.add_argument("--as-of", help="check date YYYY-MM-DD (default: today)")
    p.add_argument("--close-date", help="campaign deadline YYYY-MM-DD")
    p.add_argument("--remediation-days", type=int, help="POLICY: days allowed from a revoke decision to removal (no default)")
    p.add_argument("--rubber-min", type=int, default=20, help="minimum batch size for the rubber-stamp signal (default 20)")
    p.add_argument("--rubber-seconds", type=float, default=10, help="median seconds between decisions at or below which a batch is flagged (default 10)")
    p.add_argument("--sample", action="store_true", help="run on an embedded sample campaign")
    p.add_argument("--output", choices=["text", "json"], default="text")
    a = p.parse_args()
    if a.sample:
        decisions, population = SAMPLE_DECISIONS, SAMPLE_POPULATION
        as_of = dt.date.fromisoformat(SAMPLE_ARGS["as_of"])
        close = dt.date.fromisoformat(SAMPLE_ARGS["close_date"])
        remediation = SAMPLE_ARGS["remediation_days"]
    else:
        if not a.decisions:
            _fail("give --decisions, or --sample")
        if a.remediation_days is None:
            _fail("--remediation-days is required: it is your policy, not a standard")
        try:
            with open(a.decisions, encoding="utf-8-sig") as fh:
                decisions = fh.read()
            population = None
            if a.population:
                with open(a.population, encoding="utf-8-sig") as fh:
                    population = fh.read()
        except OSError as exc:
            _fail(str(exc))
        try:
            as_of = dt.date.fromisoformat(a.as_of) if a.as_of else dt.date.today()
            close = dt.date.fromisoformat(a.close_date) if a.close_date else None
        except ValueError as exc:
            _fail(f"bad date: {exc}")
        remediation = a.remediation_days
    if remediation < 0 or a.rubber_min < 2 or a.rubber_seconds < 0:
        _fail("--remediation-days must be 0 or more, --rubber-min at least 2, --rubber-seconds 0 or more")
    report = analyse(decisions, as_of, remediation, close, population, a.rubber_min, a.rubber_seconds)
    print(json.dumps(report, indent=2) if a.output == "json" else render(report))
    return {"COMPLETE": 0, "COMPLETE_WITH_FINDINGS": 2, "INCOMPLETE": 4}[report["verdict"]]


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/control_evidence_mapper.py (inlined — save as control_evidence_mapper.py to run)

```python
#!/usr/bin/env python3
"""Turn access_diff.py and access_review_campaign.py results into a per-control view.

An auditor does not ask "how many findings did the script produce". They ask,
control by control, what was tested, what exceptions were found, and what
evidence is kept. This script reads the --output json of the two sibling tools
and answers that for the frameworks you name.

Status per control
  FAIL                at least one BLOCKER finding maps to it
  EXCEPTIONS          findings map to it, none of them blockers
  NO_EXCEPTIONS       every input that tests it was supplied and found nothing
  PARTLY_TESTED       no exceptions, but one of the inputs that tests it was not supplied
  NOT_TESTED          none of the inputs that test it was supplied
  NOT_COVERED         these tools do not test it at all (named so nobody assumes they do)

There is no PASS. A script finding nothing is not an operating-effectiveness
conclusion; that is the auditor's call, made on the evidence listed here.

Control titles and wording are paraphrased from the public texts (AICPA TSC 2017
rev. 2022 points of focus, NIST SP 800-53 Rev 5, PCI DSS v4.0.1, 45 CFR 164.308,
PCAOB AS 1105). ISO/IEC 27001:2022 Annex A titles only: check the requirement
text against your licensed copy.

Deterministic, stdlib only, no network.

Exit codes:
    0  no exceptions in any tested control
    2  exceptions, no failures
    3  invalid input
    4  at least one control FAIL
"""

import argparse
import json
import os
import sys

FRAMEWORKS = {"iso27001": "ISO27001", "soc2": "SOC2", "nist80053": "NIST", "pci": "PCI",
              "hipaa": "HIPAA", "sox": "PCAOB"}

# control id -> (title, inputs that test it, what an auditor tests, evidence to keep)
CATALOGUE = {
    "ISO27001:A.5.15": ("Access control", [],
                        "An approved access control policy exists and is applied.",
                        "The policy, its approval record and review date."),
    "ISO27001:A.5.16": ("Identity management", ["diff"],
                        "Every identity maps to a person or an owned non-human use; the full lifecycle is managed.",
                        "Roster and account exports with pull dates, the access_diff report, orphan remediation tickets."),
    "ISO27001:A.5.18": ("Access rights", ["diff", "campaign"],
                        "Access is provisioned, reviewed at planned intervals and removed or adjusted on change or exit.",
                        "Campaign decisions with reviewer and timestamp, removal tickets, re-export showing removal."),
    "ISO27001:A.6.5": ("Responsibilities after termination or change of employment", ["diff"],
                       "Leavers and movers lose the access their old role needed.",
                       "HR termination list, account export after the exit date, disable timestamps."),
    "ISO27001:A.8.2": ("Privileged access rights", ["diff", "campaign"],
                       "Privileged access is restricted, owned and reviewed more often than standard access.",
                       "Privileged account list, last-review dates, campaign decisions for privileged lines."),
    "ISO27001:A.5.3": ("Segregation of duties", ["campaign"],
                       "Conflicting duties, including approving your own access, are separated.",
                       "Reviewer assignment rules and the campaign file showing no self-review."),
    "SOC2:CC6.1": ("Logical access security software, infrastructure and architectures", [],
                   "Access security architecture: authentication, network segmentation, encryption of credentials.",
                   "System configuration evidence; out of scope for these tools."),
    "SOC2:CC6.2": ("Registration, authorization and removal of users", ["diff", "campaign"],
                   "Users are authorized before access is issued, and credentials are removed when access is no longer authorized.",
                   "Joiner approvals (not tested here), leaver disable evidence, the access_diff report."),
    "SOC2:CC6.3": ("Authorize, modify or remove access based on roles, least privilege, SoD", ["diff", "campaign"],
                   "Access changes follow role changes, and periodic review removes what is no longer needed.",
                   "Mover tickets, campaign decisions, removal evidence."),
    "NIST:AC-2": ("Account management", ["diff", "campaign"],
                  "Accounts are authorized, monitored, reviewed at the defined frequency and removed when no longer needed (AC-2 a-j).",
                  "Account inventory, review records at the ODP frequency, disable records."),
    "NIST:AC-2(3)": ("Disable accounts", ["diff"],
                     "Expired, unassociated, policy-violating and inactive accounts are disabled within the defined period.",
                     "Inactivity report against the ODP period, disable timestamps."),
    "NIST:AC-5": ("Separation of duties", ["campaign"],
                  "Duties are separated, including review of one's own access.",
                  "Reviewer assignment and the campaign file."),
    "PCI:7.2.4": ("Review of all user accounts and access privileges", ["diff", "campaign"],
                  "All accounts, including third-party, reviewed at least every six months; inappropriate access addressed; management acknowledges.",
                  "Campaign file, management acknowledgement, removal evidence."),
    "PCI:7.2.5.1": ("Review of application and system account access", ["diff"],
                    "System and application accounts reviewed at the frequency set by the targeted risk analysis (12.3.1).",
                    "Service account inventory with owners, the targeted risk analysis, review records."),
    "PCI:8.2.5": ("Access for terminated users is immediately revoked", ["diff"],
                  "Terminated users have no active access.",
                  "Termination list, account export, disable timestamps."),
    "PCI:8.2.6": ("Inactive accounts removed or disabled within 90 days", ["diff"],
                  "No user account is inactive for more than 90 days and still enabled.",
                  "Last-login export and the access_diff inactive findings."),
    "HIPAA:164.308(a)(3)(ii)(C)": ("Termination procedures (addressable)", ["diff"],
                                    "ePHI access ends when employment ends, or a documented equivalent is in place.",
                                    "Termination procedure, disable evidence for ePHI systems, decision record if addressed differently."),
    "PCAOB:AS1105.10": ("Information produced by the entity", ["campaign"],
                        "The report the review was run on is complete and accurate, or the controls over producing it were tested.",
                        "The export query or parameters, pull timestamp, the population check in this report."),
}
SEVERITY_RANK = {"BLOCKER": 0, "HIGH": 1, "MEDIUM": 2}


def _fail(message):
    print(f"error: {message}", file=sys.stderr)
    sys.exit(3)


def _load(path, label):
    try:
        with open(path, encoding="utf-8") as fh:
            data = json.load(fh)
    except (OSError, json.JSONDecodeError) as exc:
        _fail(f"{label}: {exc}")
    if not isinstance(data, dict) or not isinstance(data.get("findings"), list):
        _fail(f"{label}: not a --output json report (no findings list)")
    return data


def map_controls(frameworks, diff=None, campaign=None):
    supplied = {k for k, v in (("diff", diff), ("campaign", campaign)) if v is not None}
    if not supplied:
        _fail("give at least one of --diff or --campaign")
    prefixes = {FRAMEWORKS[f] for f in frameworks}
    hits = {}
    for source, report in (("diff", diff), ("campaign", campaign)):
        for f in (report or {}).get("findings", []):
            for cid in f.get("controls", []):
                hits.setdefault(cid, []).append({"source": source, "code": f.get("code"), "severity": f.get("severity"),
                                                 "system": f.get("system"), "account_id": f.get("account_id")})
    controls = []
    for cid, (title, tested_by, tests, evidence) in CATALOGUE.items():
        if cid.split(":")[0] not in prefixes:
            continue
        found = sorted(hits.get(cid, []), key=lambda h: (SEVERITY_RANK.get(h["severity"], 9), h["code"] or ""))
        if not tested_by:
            status = "NOT_COVERED"
        elif not supplied & set(tested_by):
            status = "NOT_TESTED"
        elif any(h["severity"] == "BLOCKER" for h in found):
            status = "FAIL"
        elif found:
            status = "EXCEPTIONS"
        elif set(tested_by) <= supplied:
            status = "NO_EXCEPTIONS"
        else:
            status = "PARTLY_TESTED"
        controls.append({"control": cid, "title": title, "status": status, "tested_by": tested_by,
                         "auditor_tests": tests, "evidence_to_keep": evidence,
                         "exceptions": len(found), "findings": found})
    order = ["FAIL", "EXCEPTIONS", "PARTLY_TESTED", "NO_EXCEPTIONS", "NOT_TESTED", "NOT_COVERED"]
    controls.sort(key=lambda c: (order.index(c["status"]), c["control"]))
    caveats = []
    for label, report in (("access_diff", diff), ("access_review_campaign", campaign)):
        if report is not None:
            caveats += [f"{label}: {n}" for n in report.get("not_checked", []) + report.get("notes", [])]
            caveats += [f"{label}: data quality: {q}" for q in report.get("data_quality", [])]
    summary = {s: sum(c["status"] == s for c in controls) for s in order}
    return {"frameworks": sorted(frameworks), "inputs": sorted(supplied), "summary": summary,
            "controls": controls, "caveats": caveats}


def render(result):
    s = result["summary"]
    out = [f"CONTROL EVIDENCE MAP  frameworks: {', '.join(result['frameworks'])}  inputs: {', '.join(result['inputs'])}",
           " · ".join(f"{k} {v}" for k, v in s.items() if v), ""]
    for c in result["controls"]:
        out.append(f"{c['status']:<14} {c['control']:<28} {c['title']}")
        if c["findings"]:
            codes = {}
            for h in c["findings"]:
                codes[(h["severity"], h["code"])] = codes.get((h["severity"], h["code"]), 0) + 1
            out.append("               exceptions: " + ", ".join(f"{n}× {code} ({sev})" for (sev, code), n in codes.items()))
        if c["status"] != "NOT_COVERED":
            out.append(f"               auditor tests: {c['auditor_tests']}")
            out.append(f"               keep: {c['evidence_to_keep']}")
    for cav in result["caveats"]:
        out.append(f"CAVEAT  {cav}")
    out.append("")
    out.append("No status here is an audit opinion. ISO/IEC 27001 Annex A titles only; verify against your licensed copy.")
    return "\n".join(out)


def _sample():
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    import datetime as dt
    import access_diff
    import access_review_campaign as arc
    d = access_diff.analyse(access_diff.SAMPLE_ROSTER, access_diff.SAMPLE_ACCOUNTS,
                            dt.date.fromisoformat(access_diff.SAMPLE_ARGS["as_of"]),
                            access_diff.SAMPLE_ARGS["inactive_days"],
                            privileged_review_days=access_diff.SAMPLE_ARGS["privileged_review_days"])
    c = arc.analyse(arc.SAMPLE_DECISIONS, dt.date.fromisoformat(arc.SAMPLE_ARGS["as_of"]),
                    arc.SAMPLE_ARGS["remediation_days"], dt.date.fromisoformat(arc.SAMPLE_ARGS["close_date"]),
                    arc.SAMPLE_POPULATION)
    return d, c


def main():
    p = argparse.ArgumentParser(description="Map access_diff / access_review_campaign JSON findings to per-control status and evidence.")
    p.add_argument("--diff", help="access_diff.py --output json file")
    p.add_argument("--campaign", help="access_review_campaign.py --output json file")
    p.add_argument("--framework", default="iso27001,soc2",
                   help=f"comma list from {','.join(FRAMEWORKS)} (default iso27001,soc2)")
    p.add_argument("--sample", action="store_true", help="run both sibling tools on their samples and map the result")
    p.add_argument("--output", choices=["text", "json"], default="text")
    a = p.parse_args()
    frameworks = [f.strip().lower() for f in a.framework.split(",") if f.strip()]
    unknown = [f for f in frameworks if f not in FRAMEWORKS]
    if unknown or not frameworks:
        _fail(f"unknown framework(s) {', '.join(unknown) or '(none)'}; choose from {', '.join(FRAMEWORKS)}")
    if a.sample:
        diff, campaign = _sample()
    else:
        diff = _load(a.diff, "--diff") if a.diff else None
        campaign = _load(a.campaign, "--campaign") if a.campaign else None
    result = map_controls(frameworks, diff, campaign)
    print(json.dumps(result, indent=2) if a.output == "json" else render(result))
    s = result["summary"]
    return 4 if s["FAIL"] else 2 if s["EXCEPTIONS"] else 0


if __name__ == "__main__":
    sys.exit(main())
```
