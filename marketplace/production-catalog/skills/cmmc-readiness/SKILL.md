---
name: cmmc-readiness
description: 'Use when a defense contractor or subcontractor is preparing for a CMMC 2.0 Level 2 self-assessment or C3PAO assessment, checking an SPRS score against NIST SP 800-171 Rev 2, deciding what can go on a POA&M, or tracking POA&M closeout. Scores all 110 requirements with the 32 CFR 170.24 weights, blocks gaps that can never be deferred, and classifies the asset inventory into CMMC asset categories.'
argument-hint: "[assessment CSV (110 requirements) | POA&M CSV + score JSON | asset inventory CSV]"
license: MIT
metadata:
  version: 1.0.0
  build_pattern: "Three deterministic stdlib scripts (SPRS score + Conditional gate, POA&M closeout tracker, scope classifier) with blocking exit codes; requirement weights, POA&M exclusions, 0.8 threshold, 180-day closeout, asset categories and ESP rules taken from 32 CFR 170.19, 170.21, 170.22 and 170.24; FedRAMP rule from DFARS 252.204-7012(b)(2)(ii)(D)"
  distinct_from: "compliance-os (multi-framework orchestration, no CMMC); information-security-manager-iso27001 and soc2-compliance (other frameworks); access-lifecycle (access-review evidence, which also supports AC.L2-3.1.1 and PS.L2-3.9.2)"
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `references/level2_scoring_and_status.md`
- `references/rev2_rev3_and_levels.md`
- `references/scoping_and_providers.md`
- `assets/assessment.example.csv`
- `assets/assessment_readiness_signoff.md`
- `assets/inventory.example.csv`
- `assets/poam.example.csv`
- `scripts/poam_closeout.py`
- `scripts/scope_classifier.py`
- `scripts/sprs_score.py`

Save the scripts together in one folder before running them.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.

- `agents/*.md` — EXCLUDED: not referenced by the skill text; not bundled.
- `commands/*.md` — EXCLUDED: not referenced by the skill text; not bundled.
- `.claude-plugin/` — EXCLUDED: harness manifest; not bundled.
- `README.md (plugin)` — EXCLUDED: not referenced by the skill text; not bundled.


# CMMC Readiness

> **Portability:** 3 stdlib scripts, no network, no SPRS connection. Fill CSVs, run, keep the output with the SSP.
> **Not an assessment and not legal advice.** A C3PAO or DIBCAC assessor decides MET; the Affirming Official affirms in SPRS.

Level 2 assessments fail in predictable ways: a 5-point gap someone planned to
put on a POA&M, an SSP that misses half the assets, a cloud drive holding CUI
without FedRAMP, and a Conditional status that quietly expires on day 181. Each
script catches one of these before the assessor does.

## Workflow

```bash
# 1 - Scope: what is in the assessment, and what must the SSP say about it?
python3 the `scripts/scope_classifier.py` section below --inventory assets/inventory.example.csv
# 2 - Score: what is the SPRS score, and can we reach Conditional or Final status?
python3 the `scripts/sprs_score.py` section below --assessment assets/assessment.example.csv --output json > score.json
# 3 - Closeout: is the POA&M complete, deferrable, and on time?
python3 the `scripts/poam_closeout.py` section below --score score.json --poam assets/poam.example.csv \
  --conditional-date 2026-06-15 --as-of 2026-11-01
```

**Step 1** sorts every asset into the 32 CFR 170.19 categories (CUI, Security
Protection, Contractor Risk Managed, Specialized, Out-of-Scope) and blocks on
in-scope assets missing from the inventory or SSP, and on any cloud provider
holding CUI without FedRAMP Moderate or an equivalent body of evidence.

**Step 2** scores all 110 requirements (5, 3 or 1 point; partial credit only for
MFA and FIPS encryption; the SSP unscored but mandatory). It lists what must be
fixed before any assessment and what may go on a POA&M, and says how many points
short of 88 you would still be after fixing the blockers.

**Step 3** checks the POA&M against the score: every deferred gap has an item,
nothing ineligible is on it, every open item has an owner and a date before the
180-day deadline. It also prints the status calendar: closeout deadline, expiry,
and annual affirmation dates.

## The gates block on (exit 4)

1. CA.L2-3.12.4 not met: no current SSP means no assessment can finish.
2. A NOT MET requirement worth more than 1 point (except SC.L2-3.13.11 encrypted but not FIPS-validated).
3. A NOT MET AC.L2-3.1.20, AC.L2-3.1.22, PE.L2-3.10.3, 3.10.4 or 3.10.5: never deferrable.
4. A score under 88 after everything deferrable is deferred.
5. POA&M items still open after the 180-day closeout deadline, or an annual affirmation missed.
6. An in-scope asset missing from the SSP or inventory, or a CSP holding CUI without FedRAMP.

## Hard rules

- **Unassessed is not MET.** The score script refuses a file that does not list all 110 requirements.
- **MET means every objective.** The assessor tests the 320 NIST SP 800-171A objectives; one unmet objective makes the requirement NOT MET. Mark MET only with evidence per objective.
- **Score against Rev 2.** 32 CFR 170 and DFARS class deviation 2024-O0013 keep Level 2 on NIST SP 800-171 Rev 2; plan Rev 3 in the SSP roadmap, not the POA&M.
- **NA needs a reason the assessor will accept.** An NA without one is reported.
- **A POA&M is not implementation.** Deferral buys 180 days, not a waiver.
- **Never affirm for anyone.** Name the Affirming Official; the scripts only prepare the evidence.

## Scripts

| Script | Role | Exit codes |
|---|---|---|
| the `scripts/sprs_score.py` section below | 110-requirement score, Conditional/Final eligibility, fix-first list | 0 final · 2 conditional · 3 bad input · 4 not eligible |
| the `scripts/poam_closeout.py` section below | POA&M vs score, deferral eligibility, owners, 180-day deadline, affirmation calendar | 0 ready · 2 open · 3 · 4 blocked/expired |
| the `scripts/scope_classifier.py` section below | Asset inventory → 170.19 categories, SSP/inventory/diagram gaps, ESP and FedRAMP checks | 0 · 2 findings · 3 · 4 blocked |

All support `--help`, `--sample` and `--output json`.

## References and assets

- the `references/level2_scoring_and_status.md` section below — phases, weights, POA&M rules, status, affirmations (9 sources)
- the `references/scoping_and_providers.md` section below — asset categories, enclaves, ESPs and FedRAMP equivalency (6 sources)
- the `references/rev2_rev3_and_levels.md` section below — why you score Rev 2, preparing for Rev 3, Levels 1 and 3 (7 sources)
- the `assets/assessment.example.csv` section below, the `assets/poam.example.csv` section below, the `assets/inventory.example.csv` section below — input formats
- the `assets/assessment_readiness_signoff.md` section below — readiness sign-off before booking the assessment

## references/level2_scoring_and_status.md (inlined)

# Level 2 scoring, POA&M and status

What `sprs_score.py` and `poam_closeout.py` implement, with the paragraph each
rule comes from.

Confidence key: 🟢 read in the primary source · 🟡 secondary source or recalled, not re-read for this skill · 🔴 our judgment.

## Where CMMC sits in a contract

- The program rule is 32 CFR Part 170; the contract clause rule is 48 CFR (DFARS) parts 204, 212, 217 and 252, published 10 September 2025 and enforceable from **10 November 2025**. 🟡 [DFARS-FR]
- Rollout runs in four phases, each starting one year after the last (32 CFR 170.3(e)). 🟢 [170.3]
  - **Phase 1 (from 10 Nov 2025):** Level 1 (Self) or Level 2 (Self) as a condition of award. DoD may ask for Level 2 (C3PAO) instead.
  - **Phase 2 (from 10 Nov 2026):** adds Level 2 (C3PAO) as a condition of award; may be deferred to an option period.
  - **Phase 3 (from 10 Nov 2027):** Level 2 (C3PAO) for all applicable solicitations and options; Level 3 (DIBCAC) planned.
  - **Phase 4 (from 10 Nov 2028):** everything, including options on older contracts.
- The dates are derived from the 10 November 2025 start and the one-year steps. 🔴 Check the solicitation: it names the level and assessment type.

## The score (32 CFR 170.24(c)(2))

- Start at 110, one per NIST SP 800-171 Rev 2 requirement. Subtract for each NOT MET requirement. 🟢 [170.24]
- **5 points:** requirements whose absence could lead to significant exploitation of the network or exfiltration of CUI (42 fixed, plus 3.5.3 and 3.13.11 at full deduction). 🟢 [170.24]
- **3 points:** a specific, confined effect on the network and its data (14). 🟢 [170.24]
- **1 point:** the rest, with limited or indirect effect (51). 🟢 [170.24]
- **Partial credit, two requirements only:** IA.L2-3.5.3 costs 3 when MFA covers remote and privileged users only, 5 when it is not implemented; SC.L2-3.13.11 costs 3 when CUI is encrypted without FIPS-validated cryptography, 5 when it is not encrypted. 🟢 [170.24]
- **CA.L2-3.12.4 (the SSP) has no point value.** Without a current SSP the assessment cannot be completed. 🟢 [170.24] So the lowest possible score is 110 − 313 = **−203**, which matches the SPRS range. 🟡 [DoDAM]
- A requirement is MET only when all of its assessment objectives in NIST SP 800-171A are satisfied; Level 2 has 320 of them. A self-assessment that marks requirements MET without checking each objective overstates the score. 🟡 [171A]
- NOT APPLICABLE counts as MET. An enduring exception or a temporary deficiency on an operational plan of action, written into the SSP with its mitigations, is also assessed as MET. 🟢 [170.24] The assessor still has to accept the reason, so `sprs_score.py` flags an NA with no justification. 🔴
- The Basic self-assessment score that DFARS 252.204-7019/-7020 asks contractors to post in SPRS uses the same DoD Assessment Methodology weights. 🟡 [DoDAM]

## POA&M rules (32 CFR 170.21)

- A Level 2 POA&M is allowed only if **score ÷ 110 ≥ 0.8**, which is 88 or more. 🟢 [170.21]
- Only requirements worth **1 point** may be on it, with one exception: SC.L2-3.13.11 when encryption is used but not FIPS-validated (3 points). 🟢 [170.21]
- **Never on a POA&M:** AC.L2-3.1.20 (external connections), AC.L2-3.1.22 (public posting), CA.L2-3.12.4 (SSP), PE.L2-3.10.3 (escort visitors), PE.L2-3.10.4 (physical access logs), PE.L2-3.10.5 (physical access devices). 🟢 [170.21] Five of the six are also Level 1 practices, and Level 1 allows no POA&M at all; the sixth is the SSP. That link is our reading of why. 🔴
- A POA&M does not substitute for implementation, and every NOT MET requirement must have one. 🟢 [170.24]
- **Closeout within 180 days** of the Conditional CMMC Status Date. It covers only the requirements on the POA&M. The OSA performs it for Level 2 (Self); a C3PAO performs it for Level 2 (C3PAO). If it is not closed in time, the Conditional status **expires**. 🟢 [170.21]

What this means in practice: of the 51 one-point requirements, 5 are excluded, so
46 can ever be deferred, and only 22 of them fit under the 88 floor. Every 5- and 3-point gap (except non-FIPS encryption) must be fixed before
the assessment. 🔴

## Status, validity and affirmations

- A CMMC Status is valid for **three years**; a Final status keeps the three years from the Conditional status date. 🟢 [CIO]
- Affirmations are entered in SPRS by the **Affirming Official**, a senior person in the OSA responsible for compliance. They are due on reaching Conditional status, on reaching Final status, after a POA&M closeout, and **annually** after the Final status date. 🟢 [170.22]
- An assessment lapses if the annual affirmation is not made. 🟢 [CIO] An affirmation is a representation to the government, so a false one carries False Claims Act exposure. 🟡 [DOJ-CCI]

## Sources

- [170.3] 32 CFR 170.3, Applicability (phases in (e)). https://www.law.cornell.edu/cfr/text/32/170.3
- [170.21] 32 CFR 170.21, Plan of Action and Milestones requirements. https://www.law.cornell.edu/cfr/text/32/170.21
- [170.22] 32 CFR 170.22, Affirmation. https://www.law.cornell.edu/cfr/text/32/170.22
- [170.24] 32 CFR 170.24, CMMC Scoring Methodology. https://www.law.cornell.edu/cfr/text/32/170.24
- [DFARS-FR] DoD, *DFARS: Assessing Contractor Implementation of Cybersecurity Requirements*, final rule, Federal Register doc. 2025-17359 (10 Sep 2025). Summary used: https://www.grfcpa.com/resource/dfars-publishes-final-rule-on-cmmc-effective-november-10/
- [CIO] DoD CIO, *About CMMC*. https://dodcio.defense.gov/cmmc/about
- [DoDAM] DoD, *NIST SP 800-171 DoD Assessment Methodology*, Version 1.2.1 (24 June 2020).
- [171A] NIST SP 800-171A, *Assessing Security Requirements for CUI* (June 2018). https://csrc.nist.gov/pubs/sp/800/171/a/final
- [DOJ-CCI] U.S. Department of Justice, Civil Cyber-Fraud Initiative (announced 6 October 2021). https://www.justice.gov/opa/pr/deputy-attorney-general-lisa-o-monaco-announces-new-civil-cyber-fraud-initiative

## references/rev2_rev3_and_levels.md (inlined)

# Rev 2 vs Rev 3, and Levels 1 and 3

The community request behind this skill asked for Level 2 "grounded in NIST SP
800-171 Rev 2 with the option to comply with Rev 3 in the future". This is how
to hold both without scoring against the wrong one.

Confidence key: 🟢 read in the primary source · 🟡 secondary source or recalled, not re-read for this skill · 🔴 our judgment.

## Score against Rev 2

- 32 CFR Part 170 assesses Level 2 against **NIST SP 800-171 Rev 2**: 110 requirements in 14 families, scored per 170.24. 🟢 [170.24]
- On 2 May 2024 DoD issued class deviation 2024-O0013 so that DFARS 252.204-7012 keeps pointing at Rev 2 rather than "the version in effect at the time of solicitation". 🟡 [Dev]
- NIST published Rev 3 in May 2024: 97 requirements in 17 families, with organization-defined parameters (ODPs) that DoD sets. 🟡 [R3]

So `sprs_score.py` scores only Rev 2 identifiers (`AC.L2-3.1.1` style) and refuses
anything else. Do not mix Rev 3 identifiers into the assessment file. 🔴

## Getting ready for Rev 3 without paying twice

Our recommendation, not a rule: 🔴

1. Implement and evidence to Rev 2; that is what is assessed and what the score reflects.
2. Keep the evidence per *capability* (MFA, logging, configuration baseline), not per requirement number, so it re-maps when the numbering changes.
3. Where Rev 3 adds or tightens (supply chain risk management, the new planning family, ODP-set frequencies), note the gap in the SSP's roadmap section, not in the POA&M: a POA&M item for a Rev 3 requirement is not a Rev 2 gap and confuses the assessor.
4. Watch for a DFARS change or a new class deviation; that, not the NIST publication, is the trigger.

## Level 1 and Level 3 in one paragraph each

- **Level 1 (Self):** the 15 safeguarding requirements of FAR 52.204-21, annual self-assessment and annual affirmation, all MET, **no POA&M**. 🟢 [CIO] This skill does not score Level 1; its practices are a subset of Level 2, so a clean Level 2 file covers them. 🔴
- **Level 3 (DIBCAC):** requires a Final Level 2 (C3PAO) status first, then 24 selected NIST SP 800-172 requirements assessed by DCMA DIBCAC, each worth 1 point. 🟢 [170.24][CIO]

## Sources

- [170.24] 32 CFR 170.24, CMMC Scoring Methodology. https://www.law.cornell.edu/cfr/text/32/170.24
- [CIO] DoD CIO, *About CMMC*. https://dodcio.defense.gov/cmmc/about
- [Dev] Crowell & Moring, "Miss Me With Rev 3, Says DoD" (on Class Deviation 2024-O0013, 2 May 2024). https://www.crowell.com/en/insights/client-alerts/miss-me-with-rev-3-says-dod-dod-issues-class-deviation-linking-dfars-7012-to-nist-sp-800-171-rev-2
- [R2] NIST SP 800-171 Rev. 2, *Protecting CUI in Nonfederal Systems and Organizations*. https://csrc.nist.gov/pubs/sp/800/171/r2/upd1/final
- [R2A] NIST SP 800-171A, *Assessing Security Requirements for CUI* (June 2018). https://csrc.nist.gov/pubs/sp/800/171/a/final
- [R3] NIST SP 800-171 Rev. 3 (May 2024). https://csrc.nist.gov/pubs/sp/800/171/r3/final
- [172] NIST SP 800-172, *Enhanced Security Requirements for Protecting CUI*. https://csrc.nist.gov/pubs/sp/800/172/final

## references/scoping_and_providers.md (inlined)

# Scoping and external providers

What `scope_classifier.py` implements. Scope is the biggest cost lever in a
Level 2 assessment: every in-scope asset is assessed or documented, and a
provider that holds CUI brings its own evidence burden.

Confidence key: 🟢 read in the primary source · 🟡 secondary source or recalled, not re-read for this skill · 🔴 our judgment.

## Asset categories (32 CFR 170.19(c)(1), Table 3)

| Category | What it is | OSA must | Assessor does |
|---|---|---|---|
| CUI Asset | Processes, stores or transmits CUI | Inventory, SSP, scope diagram | Assesses all Level 2 requirements |
| Security Protection Asset | Provides security functions to the scope | Same | Assesses the requirements relevant to the capability |
| Contractor Risk Managed Asset | **Can**, but is not intended to, handle CUI because of policies, procedures and practices; need not be separated | Same | Reviews the SSP; may run a limited check that "shall not materially increase the assessment duration nor the assessment cost" |
| Specialized Asset | Can handle CUI but cannot be fully secured: IoT, IIoT, OT, GFE, restricted information systems, test equipment | Same, plus show they are managed under risk-based policy | Reviews the SSP; not assessed against other requirements |
| Out-of-Scope Asset | Cannot handle CUI and protects nothing in scope, or is physically or logically separated | Be ready to justify it | Nothing |

🟢 [170.19] A VDI client configured to pass only keyboard, video and mouse data is
out of scope. 🟢 [170.19] An asset that fits any in-scope category cannot be called
out of scope. 🟢 [170.19]

`scope_classifier.py` applies the categories in this order: specialized type
first, then VDI, then CUI, then security function, then the CRMA test. The order
is ours; the rule describes the categories, not a sequence. 🔴

## Where scoping usually goes wrong

- **A CRMA without the policy.** The category exists only "because of policy, procedures and practices in place". If you cannot point to them, expect the assessor to treat the asset as a CUI asset. 🟢 [170.19] The script asks for `policy_ref`. 🔴
- **An asset in the diagram but not the SSP**, or the reverse. Table 3 asks for all three: inventory, SSP and diagram. The SSP gap also hits CA.L2-3.12.4, which blocks the whole assessment. 🟢 [170.19][170.24]
- **The enclave that leaks.** An enclave narrows scope only if the separation is real. Shared admin accounts, shared identity, or file sync between enclave and corporate network bring the corporate side back in. 🔴 The DoD CMMC Scoping Guide gives the same warning in its examples. 🟡 [ScopeGuide]

## External Service Providers (170.19(c)(2), Table 4)

| Provider holds | Cloud provider (CSP) | Not a CSP |
|---|---|---|
| CUI (with or without SPD) | Must meet the FedRAMP requirements of DFARS 252.204-7012 | Its services are in your scope and assessed with you |
| Security Protection Data only | Assessed as a Security Protection Asset | Assessed as a Security Protection Asset |
| Neither | Not an ESP under CMMC | Not an ESP under CMMC |

🟢 [170.19] The OSA documents each ESP in its SSP, and the ESP's service
description and customer responsibility matrix must match. 🟢 [170.19]

**FedRAMP for a CSP holding CUI.** DFARS 252.204-7012(b)(2)(ii)(D) requires the
CSP to meet security requirements equivalent to the FedRAMP Moderate baseline. 🟡 [7012]
DoD CIO's December 2023 memo on FedRAMP Moderate equivalency says a non-authorized
offering is equivalent only if a FedRAMP-recognized 3PAO assessed it, all controls
in the Moderate baseline are met with no open POA&M items from that assessment, and
the contractor holds the body of evidence (SSP, SAP, SAR, POA&M). The contractor
answers for that evidence. 🟡 [Equiv]

`scope_classifier.py` blocks on a CSP holding CUI with FedRAMP `none` or `unknown`,
and warns on `equivalent` so you go and collect the evidence. 🔴

## Sources

- [170.19] 32 CFR 170.19, CMMC scoping. https://www.law.cornell.edu/cfr/text/32/170.19
- [170.24] 32 CFR 170.24, CMMC Scoring Methodology (SSP rule). https://www.law.cornell.edu/cfr/text/32/170.24
- [7012] DFARS 252.204-7012, Safeguarding Covered Defense Information and Cyber Incident Reporting. https://www.acquisition.gov/dfars/252.204-7012-safeguarding-covered-defense-information-and-cyber-incident-reporting.
- [Equiv] DoD CIO, *FedRAMP Moderate Equivalency for Cloud Service Provider's (CSP) Cloud Service Offerings* (December 2023). Summary used: https://cloudsecurityalliance.org/articles/fedramp-moderate-equivalency-for-cloud-service-providers-explained
- [ScopeGuide] DoD CIO, *CMMC Scoping Guide – Level 2*. https://dodcio.defense.gov/cmmc/Resources-Documentation/
- [800-171] NIST SP 800-171 Rev. 2, §1.1 (scope of the requirements). https://csrc.nist.gov/pubs/sp/800/171/r2/upd1/final

## assets/assessment.example.csv (inlined)

```csv
requirement_id,status,justification,evidence
AC.L2-3.1.1,MET,,
AC.L2-3.1.2,MET,,
AC.L2-3.1.3,MET,,
AC.L2-3.1.4,MET,,
AC.L2-3.1.5,MET,,
AC.L2-3.1.6,MET,,
AC.L2-3.1.7,MET,,
AC.L2-3.1.8,MET,,
AC.L2-3.1.9,MET,,
AC.L2-3.1.10,MET,,
AC.L2-3.1.11,MET,,
AC.L2-3.1.12,MET,,
AC.L2-3.1.13,MET,,
AC.L2-3.1.14,MET,,
AC.L2-3.1.15,MET,,
AC.L2-3.1.16,MET,,
AC.L2-3.1.17,MET,,
AC.L2-3.1.18,MET,,
AC.L2-3.1.19,MET,,
AC.L2-3.1.21,MET,,
AC.L2-3.1.22,MET,,
AT.L2-3.2.1,MET,,
AT.L2-3.2.2,MET,,
AT.L2-3.2.3,MET,,
AU.L2-3.3.1,MET,,
AU.L2-3.3.2,MET,,
AU.L2-3.3.3,MET,,
AU.L2-3.3.5,MET,,
AU.L2-3.3.6,MET,,
AU.L2-3.3.7,MET,,
AU.L2-3.3.8,MET,,
AU.L2-3.3.9,MET,,
CM.L2-3.4.1,MET,,
CM.L2-3.4.2,MET,,
CM.L2-3.4.3,MET,,
CM.L2-3.4.4,MET,,
CM.L2-3.4.5,MET,,
CM.L2-3.4.6,MET,,
CM.L2-3.4.7,MET,,
CM.L2-3.4.8,MET,,
IA.L2-3.5.1,MET,,
IA.L2-3.5.2,MET,,
IA.L2-3.5.4,MET,,
IA.L2-3.5.5,MET,,
IA.L2-3.5.6,MET,,
IA.L2-3.5.7,MET,,
IA.L2-3.5.8,MET,,
IA.L2-3.5.9,MET,,
IA.L2-3.5.10,MET,,
IA.L2-3.5.11,MET,,
IR.L2-3.6.1,MET,,
IR.L2-3.6.2,MET,,
IR.L2-3.6.3,MET,,
MA.L2-3.7.1,MET,,
MA.L2-3.7.2,MET,,
MA.L2-3.7.3,MET,,
MA.L2-3.7.4,MET,,
MA.L2-3.7.5,MET,,
MA.L2-3.7.6,MET,,
MP.L2-3.8.1,MET,,
MP.L2-3.8.2,MET,,
MP.L2-3.8.3,MET,,
MP.L2-3.8.4,MET,,
MP.L2-3.8.5,MET,,
MP.L2-3.8.6,MET,,
MP.L2-3.8.7,MET,,
MP.L2-3.8.8,MET,,
MP.L2-3.8.9,MET,,
PS.L2-3.9.1,MET,,
PS.L2-3.9.2,MET,,
PE.L2-3.10.1,MET,,
PE.L2-3.10.2,MET,,
PE.L2-3.10.3,MET,,
PE.L2-3.10.4,MET,,
PE.L2-3.10.5,MET,,
RA.L2-3.11.1,MET,,
RA.L2-3.11.2,MET,,
RA.L2-3.11.3,MET,,
CA.L2-3.12.1,MET,,
CA.L2-3.12.2,MET,,
CA.L2-3.12.3,MET,,
CA.L2-3.12.4,MET,,
SC.L2-3.13.1,MET,,
SC.L2-3.13.2,MET,,
SC.L2-3.13.3,MET,,
SC.L2-3.13.4,MET,,
SC.L2-3.13.5,MET,,
SC.L2-3.13.6,MET,,
SC.L2-3.13.7,MET,,
SC.L2-3.13.8,MET,,
SC.L2-3.13.9,MET,,
SC.L2-3.13.10,MET,,
SC.L2-3.13.12,MET,,
SC.L2-3.13.13,MET,,
SC.L2-3.13.15,MET,,
SC.L2-3.13.16,MET,,
SI.L2-3.14.1,MET,,
SI.L2-3.14.2,MET,,
SI.L2-3.14.3,MET,,
SI.L2-3.14.4,MET,,
SI.L2-3.14.5,MET,,
SI.L2-3.14.6,MET,,
SI.L2-3.14.7,MET,,
AC.L2-3.1.20,MET,,
AU.L2-3.3.4,NOT_MET,,SIEM alerting on log pipeline failure not configured
IA.L2-3.5.3,MET,,Entra ID conditional access: MFA for all users (policy CA-001)
SC.L2-3.13.11,PARTIAL,,BitLocker in non-FIPS mode on engineering laptops
PE.L2-3.10.6,NA,No alternate work sites: remote work prohibited for CUI by policy SEC-04,
SC.L2-3.13.14,NA,No VoIP in the CUI enclave (network diagram v4),
CM.L2-3.4.9,NOT_MET,,No control over user-installed software on CAD workstations
```

## assets/assessment_readiness_signoff.md (inlined)

# CMMC Level 2 readiness sign-off

One sheet per assessment scope. Attach the `--output json` results of
`sprs_score.py`, `scope_classifier.py` and, if you defer anything,
`poam_closeout.py`. This sheet records readiness; it is not an affirmation.
Affirmations are made in SPRS by the Affirming Official.

| Field | Value |
|---|---|
| Organization / CAGE code | |
| Assessment scope name (enclave, whole company) | |
| Contract requirement | Level 2 (Self) / Level 2 (C3PAO) |
| SSP version and date | |
| Scope verdict (`scope_classifier.py`) | CLEAN / FINDINGS / BLOCKED |
| Assets in scope / out of scope | / |
| Score (`sprs_score.py`) | ___ / 110 |
| Score verdict | FINAL_ELIGIBLE / CONDITIONAL_ELIGIBLE / NOT_ELIGIBLE / BLOCKED_NO_SSP |
| Requirements deferred to POA&M | |
| Planned assessment date | |

## Before booking the assessment

- [ ] Every "fix before any assessment" item from `sprs_score.py` is implemented and re-scored.
- [ ] No NA without a written reason in the SSP.
- [ ] Every in-scope asset is in the inventory, the SSP and the scope diagram.
- [ ] Every cloud provider holding CUI has FedRAMP Moderate (or higher) authorization, or you hold its equivalency body of evidence.
- [ ] Every ESP has a customer responsibility matrix that matches the SSP.
- [ ] Evidence is filed per capability (MFA, logging, baselines), with the date it was produced.

## If the result will be Conditional

- Conditional status date (expected): ______
- Closeout deadline (status date + 180 days): ______
- Closeout assessment performed by: OSA / C3PAO (name) ______
- Owner of each POA&M item named: yes / no

## Sign-off

| Role | Name | Date |
|---|---|---|
| Prepared by (compliance lead) | | |
| Reviewed by (IT / security owner) | | |
| Affirming Official (informed, not affirming here) | | |

## assets/inventory.example.csv (inlined)

```csv
asset,type,cui,security_function,separated,in_inventory,in_ssp,in_diagram,policy_ref,justification,provider,provider_is_csp,provider_data,fedramp,crm,vdi_kvm_only
eng-ws-01,endpoint,yes,no,no,yes,yes,yes,,,,,,,,
eng-ws-02,endpoint,yes,no,no,yes,no,yes,,,,,,,,
fileserver-cui,server,yes,no,no,yes,yes,yes,,,,,,,,
m365-gcc-high,saas,yes,no,no,yes,yes,yes,,,Microsoft,yes,cui,high,yes,
cad-vault,saas,yes,no,no,yes,yes,no,,,VaultCo,yes,cui,none,no,
siem,saas,no,yes,no,yes,yes,yes,,,LogCo,yes,spd,equivalent,yes,
edr-console,server,no,yes,no,yes,yes,yes,,,,,,,,
hr-laptop-07,endpoint,restricted,no,no,yes,yes,yes,,,,,,,,
cmm-machine,test_equipment,yes,no,no,yes,yes,yes,POL-OT-02,,,,,,,
lobby-kiosk,endpoint,no,no,no,yes,no,no,,,,,,,,
vdi-thin-client,vdi_client,no,no,no,yes,no,no,,,,,,,,yes
```

## assets/poam.example.csv (inlined)

```csv
requirement_id,status,owner,milestone_date,closed_date,evidence
AU.L2-3.3.4,CLOSED,j.ortiz@example.com,2026-08-15,2026-08-10,SIEM rule LOG-PIPE-01 alert screenshot + test ticket SEC-311
CM.L2-3.4.9,OPEN,j.ortiz@example.com,2026-11-30,,
SC.L2-3.13.11,OPEN,a.ng@example.com,2026-11-30,,
```

## scripts/poam_closeout.py (inlined — save as poam_closeout.py to run)

```python
#!/usr/bin/env python3
"""Track a CMMC Level 2 POA&M to closeout and keep the status dates honest.

Conditional CMMC status lasts 180 days. If every POA&M item is not closed and
confirmed by a closeout assessment inside that window, the Conditional status
expires (32 CFR 170.21(b)). This script reads the score from sprs_score.py and
the POA&M, then checks that the POA&M covers exactly the deferred gaps, that
each item may be deferred at all, and how many days are left.

Findings
  NOT_CONDITIONAL       the score is not Conditional-eligible: there is nothing to close out    BLOCKER
  POAM_INELIGIBLE       an item that may never be on a POA&M (170.21(a)(2))                     BLOCKER
  GAP_NOT_ON_POAM       a NOT MET or PARTIAL requirement with no POA&M item                     BLOCKER
  WINDOW_EXPIRED        open items after the 180-day closeout deadline: status has expired     BLOCKER
  AFFIRMATION_OVERDUE   no affirmation since the last anniversary of the Final status date      BLOCKER
  MILESTONE_AFTER_DEADLINE  an item planned to finish after the deadline                         HIGH
  NO_OWNER              an open item with nobody named                                          HIGH
  CLOSED_NO_EVIDENCE    marked closed with no evidence; the closeout assessment retests it      HIGH
  DEADLINE_NEAR         deadline inside --warn-days with items still open                       MEDIUM
  NOT_A_GAP             a POA&M item for a requirement the score shows as MET or NA             MEDIUM

Dates (32 CFR 170.4, 170.21(b), 170.22)
  closeout deadline     Conditional status date + 180 days
  status valid until    Conditional status date + 3 years (a Final status keeps that date)
  affirmations          at Conditional status, at closeout, then every year after the Final status date

POA&M CSV columns: requirement_id, status (OPEN|CLOSED), owner, milestone_date, closed_date, evidence

Deterministic, stdlib only, no network. The closeout assessment itself is done
by the OSA (Level 2 Self) or a C3PAO (Level 2 C3PAO); this script only says
whether you are ready for it.

Exit codes:
    0  READY_FOR_CLOSEOUT (every item closed with evidence) or FINAL (nothing deferred)
    2  ON_TRACK or AT_RISK (open items, deadline not passed)
    3  invalid input
    4  BLOCKED or EXPIRED
"""

import argparse
import csv
import datetime as dt
import io
import json
import sys

WINDOW_DAYS = 180

SAMPLE_SCORE = {
    "verdict": "CONDITIONAL_ELIGIBLE",
    "score": 105,
    "requirements": [
        {"id": "AU.L2-3.3.4", "status": "NOT_MET", "deduction": 1, "poam_eligible": True},
        {"id": "CM.L2-3.4.9", "status": "NOT_MET", "deduction": 1, "poam_eligible": True},
        {"id": "SC.L2-3.13.11", "status": "PARTIAL", "deduction": 3, "poam_eligible": True},
        {"id": "MP.L2-3.8.4", "status": "NOT_MET", "deduction": 1, "poam_eligible": True},
        {"id": "IA.L2-3.5.3", "status": "MET", "deduction": 0},
    ],
}
SAMPLE_POAM = """requirement_id,status,owner,milestone_date,closed_date,evidence
AU.L2-3.3.4,CLOSED,j.ortiz@example.com,2026-08-15,2026-08-10,SIEM rule LOG-PIPE-01 alert screenshot + test ticket SEC-311
CM.L2-3.4.9,OPEN,j.ortiz@example.com,2026-12-20,,
SC.L2-3.13.11,OPEN,,2026-11-30,,
IA.L2-3.5.3,CLOSED,m.kim@example.com,2026-07-01,2026-07-01,
"""
SEVERITY_ORDER = {"BLOCKER": 0, "HIGH": 1, "MEDIUM": 2}


def parse_date(s, field):
    s = (s or "").strip()
    if not s:
        return None
    try:
        return dt.date.fromisoformat(s[:10])
    except ValueError:
        raise ValueError(f"{field}: '{s}' is not a YYYY-MM-DD date")


def add_years(d, n):
    try:
        return d.replace(year=d.year + n)
    except ValueError:  # 29 February
        return d.replace(year=d.year + n, day=28)


def short_id(raw):
    raw = (raw or "").strip()
    return raw.split("-", 1)[1].strip() if "-" in raw else raw


def check(score, poam_text, conditional, as_of, warn_days, final=None, last_affirmation=None):
    findings = []

    def add(sev, code, rid, detail):
        findings.append({"severity": sev, "code": code, "id": rid, "detail": detail})

    verdict_in = score.get("verdict")
    gaps = {short_id(r["id"]): r for r in score.get("requirements", [])
            if r.get("status") in ("NOT_MET", "PARTIAL")}
    if verdict_in == "FINAL_ELIGIBLE" and not gaps:
        return {"verdict": "FINAL", "detail": "Score is 110: nothing is deferred, so there is no POA&M to close.",
                "findings": []}
    if verdict_in != "CONDITIONAL_ELIGIBLE":
        add("BLOCKER", "NOT_CONDITIONAL", "-",
            f"score verdict is {verdict_in}: fix the gaps that cannot be deferred before planning a closeout")

    reader = csv.DictReader(io.StringIO(poam_text))
    need = {"requirement_id", "status"}
    if not reader.fieldnames or not need <= set(reader.fieldnames):
        raise ValueError("POA&M CSV needs columns requirement_id and status (plus owner, milestone_date, closed_date, evidence)")
    deadline = conditional + dt.timedelta(days=WINDOW_DAYS)
    items, seen = [], set()
    for line, r in enumerate(reader, start=2):
        rid_raw = (r.get("requirement_id") or "").strip()
        rid = short_id(rid_raw)
        status = (r.get("status") or "").strip().upper()
        if status not in ("OPEN", "CLOSED"):
            raise ValueError(f"line {line}: status '{r.get('status')}' must be OPEN or CLOSED")
        if rid in seen:
            raise ValueError(f"line {line}: {rid_raw} listed twice")
        seen.add(rid)
        milestone = parse_date(r.get("milestone_date"), f"line {line} milestone_date")
        closed = parse_date(r.get("closed_date"), f"line {line} closed_date")
        owner = (r.get("owner") or "").strip()
        evidence = (r.get("evidence") or "").strip()
        items.append({"id": rid_raw, "status": status, "owner": owner, "milestone_date": str(milestone or ""),
                      "closed_date": str(closed or "")})
        gap = gaps.get(rid)
        if gap is None:
            add("MEDIUM", "NOT_A_GAP", rid_raw,
                "the score shows this requirement MET or NA; drop the item or correct the assessment")
            continue
        if not gap.get("poam_eligible", False):
            add("BLOCKER", "POAM_INELIGIBLE", rid_raw,
                gap.get("poam_reason", "this requirement may not be deferred") + "; implement it before the assessment")
        if status == "CLOSED":
            if not evidence:
                add("HIGH", "CLOSED_NO_EVIDENCE", rid_raw,
                    "record what proves it (config export, screenshot, ticket); the closeout assessment retests it")
            continue
        if not owner:
            add("HIGH", "NO_OWNER", rid_raw, "name the person who will close it")
        if milestone and milestone > deadline:
            add("HIGH", "MILESTONE_AFTER_DEADLINE", rid_raw,
                f"planned {milestone}, deadline {deadline}: finish earlier or the Conditional status expires")
    for rid, gap in gaps.items():
        if rid not in seen:
            add("BLOCKER", "GAP_NOT_ON_POAM", gap["id"],
                "every NOT MET requirement needs a POA&M item (32 CFR 170.24)")

    open_items = [i for i in items if i["status"] == "OPEN" and short_id(i["id"]) in gaps]
    days_left = (deadline - as_of).days
    if open_items and as_of > deadline:
        add("BLOCKER", "WINDOW_EXPIRED", "-",
            f"{len(open_items)} item(s) still open {-days_left} day(s) after the {deadline} deadline: "
            "the Conditional status has expired (32 CFR 170.21(b)); a new assessment is needed")
    elif open_items and days_left <= warn_days:
        add("MEDIUM", "DEADLINE_NEAR", "-",
            f"{days_left} day(s) to {deadline} with {len(open_items)} item(s) open; book the closeout assessment now")

    calendar = {
        "conditional_status_date": str(conditional),
        "closeout_deadline": str(deadline),
        "days_to_closeout_deadline": days_left,
        "status_valid_until": str(add_years(conditional, 3)),
        "affirmations": ["at Conditional status (" + str(conditional) + ")", "at POA&M closeout"],
    }
    if final:
        anniversaries = [add_years(final, n) for n in range(1, 4)]
        calendar["final_status_date"] = str(final)
        calendar["annual_affirmations_due"] = [str(d) for d in anniversaries if d <= add_years(conditional, 3)]
        past = [d for d in anniversaries if d <= as_of]
        if past and (last_affirmation is None or last_affirmation < past[-1]):
            add("BLOCKER", "AFFIRMATION_OVERDUE", "-",
                f"annual affirmation due {past[-1]} not recorded; without it the status lapses (32 CFR 170.22)")
    if any(f["severity"] == "BLOCKER" for f in findings):
        v = "EXPIRED" if any(f["code"] == "WINDOW_EXPIRED" for f in findings) else "BLOCKED"
    elif not open_items and not any(f["code"] == "CLOSED_NO_EVIDENCE" for f in findings):
        v = "READY_FOR_CLOSEOUT"
    elif any(f["severity"] == "HIGH" for f in findings) or any(f["code"] == "DEADLINE_NEAR" for f in findings):
        v = "AT_RISK"
    else:
        v = "ON_TRACK"
    findings.sort(key=lambda f: SEVERITY_ORDER[f["severity"]])
    return {"verdict": v, "as_of": str(as_of), "open_items": len(open_items),
            "deferred_gaps": len(gaps), "calendar": calendar, "findings": findings, "items": items}


def render(out):
    if out["verdict"] == "FINAL":
        return out["detail"]
    c = out["calendar"]
    lines = [f"POA&M closeout: {out['verdict']}   ({out['open_items']} of {out['deferred_gaps']} deferred gap(s) open)",
             f"  Conditional status {c['conditional_status_date']} → closeout deadline {c['closeout_deadline']}"
             f" ({c['days_to_closeout_deadline']} day(s) from {out['as_of']})",
             f"  Status valid until {c['status_valid_until']}"]
    if c.get("annual_affirmations_due"):
        lines.append("  Annual affirmations due: " + ", ".join(c["annual_affirmations_due"]))
    for f in out["findings"]:
        lines.append(f"[{f['severity']}] {f['code']} {f['id']}: {f['detail']}")
    lines.append("Closeout is confirmed by the OSA (Level 2 Self) or a C3PAO (Level 2 C3PAO), not by this script.")
    return "\n".join(lines)


EXIT = {"FINAL": 0, "READY_FOR_CLOSEOUT": 0, "ON_TRACK": 2, "AT_RISK": 2, "BLOCKED": 4, "EXPIRED": 4}


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__.split("\n\n")[0],
                                epilog="Exit codes: 0 ready or final, 2 on track or at risk, 3 invalid input, 4 blocked or expired.")
    p.add_argument("--score", help="JSON written by sprs_score.py --output json")
    p.add_argument("--poam", help="POA&M CSV")
    p.add_argument("--conditional-date", help="Conditional CMMC Status Date, YYYY-MM-DD")
    p.add_argument("--final-date", help="Final CMMC Status Date, if reached (enables annual affirmation checks)")
    p.add_argument("--last-affirmation", help="date of the most recent SPRS affirmation")
    p.add_argument("--as-of", help="evaluation date (default: today)")
    p.add_argument("--warn-days", type=int, default=30, help="flag the deadline this many days ahead (default 30)")
    p.add_argument("--sample", action="store_true", help="run on a built-in example")
    p.add_argument("--output", choices=["text", "json"], default="text")
    p.add_argument("--json", action="store_true", help="shorthand for --output json")
    a = p.parse_args(argv)
    if a.json:
        a.output = "json"
    try:
        if a.sample:
            score, poam_text = SAMPLE_SCORE, SAMPLE_POAM
            conditional, as_of = dt.date(2026, 6, 15), dt.date(2026, 11, 20)
        else:
            if not (a.score and a.poam and a.conditional_date):
                p.print_usage(sys.stderr)
                print("error: give --score, --poam and --conditional-date, or --sample", file=sys.stderr)
                return 3
            with open(a.score, encoding="utf-8") as fh:
                score = json.load(fh)
            with open(a.poam, newline="", encoding="utf-8-sig") as fh:
                poam_text = fh.read()
            conditional = parse_date(a.conditional_date, "--conditional-date")
            as_of = parse_date(a.as_of, "--as-of") or dt.date.today()
        final = parse_date(a.final_date, "--final-date")
        last_aff = parse_date(a.last_affirmation, "--last-affirmation")
        if final and final < conditional:
            raise ValueError("--final-date is before --conditional-date")
        out = check(score, poam_text, conditional, as_of, a.warn_days, final, last_aff)
    except (OSError, ValueError, KeyError, json.JSONDecodeError) as e:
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

## scripts/scope_classifier.py (inlined — save as scope_classifier.py to run)

```python
#!/usr/bin/env python3
"""Sort an asset inventory into CMMC Level 2 asset categories and find the scoping gaps an assessor will.

Scope decides cost: every asset in the CMMC Assessment Scope is assessed or at
least documented, so a wrong category either inflates the assessment or fails
it. Categories and treatment follow 32 CFR 170.19(c), Tables 3 and 4.

Categories (decision order)
  SPECIALIZED          IoT, IIoT, OT, GFE, restricted information systems and test equipment that
                       can handle CUI: inventory, SSP, diagram, risk-based policy; SSP reviewed, not assessed
  OUT_OF_SCOPE (VDI)   a VDI client limited to keyboard, video and mouse data
  CUI_ASSET            processes, stores or transmits CUI: assessed against all 110 requirements
  SECURITY_PROTECTION  provides security functions to the scope (including an ESP holding only
                       Security Protection Data): assessed against the requirements it supports
  CRMA                 can, but is not intended to, handle CUI because of policy: SSP reviewed,
                       limited check possible
  OUT_OF_SCOPE         cannot handle CUI and protects nothing in scope: be ready to justify it

Findings
  NOT_IN_SSP / NOT_IN_INVENTORY  in-scope asset missing from the SSP or asset inventory      BLOCKER
  CSP_NOT_FEDRAMP                cloud provider holding CUI without FedRAMP Moderate or an
                                 equivalent body of evidence (DFARS 252.204-7012(b)(2)(ii)(D)) BLOCKER
  NOT_IN_DIAGRAM                 in-scope asset missing from the assessment-scope diagram   HIGH
  NO_POLICY                      CRMA or specialized asset with no policy that governs it   HIGH
  ESP_NO_CRM                     provider handling CUI or SPD with no customer responsibility matrix HIGH
  FEDRAMP_EQUIVALENT             CSP relying on equivalency: you must hold its evidence     MEDIUM
  SPD_PROVIDER_IN_SCOPE          provider holding only Security Protection Data: assessed as an SPA MEDIUM
  OOS_UNJUSTIFIED                out of scope but not separated and no justification given  MEDIUM

Inventory CSV columns
  asset, type, cui (yes|restricted|no), security_function (yes|no), separated (yes|no),
  in_inventory, in_ssp, in_diagram (yes|no), policy_ref, justification,
  provider, provider_is_csp (yes|no), provider_data (cui|spd|none),
  fedramp (moderate|high|equivalent|none|unknown), crm (yes|no), vdi_kvm_only (yes|no)
  type: endpoint, server, network, saas, iaas, iot, iiot, ot, gfe, ris, test_equipment, vdi_client, other
  cui=restricted means the asset can handle CUI but policy keeps CUI off it (the CRMA test).

Deterministic, stdlib only, no network. Not a scoping decision: the C3PAO
agrees the scope at the start of the assessment.

Exit codes:
    0  CLEAN
    2  FINDINGS (no blockers)
    3  invalid input
    4  BLOCKED
"""

import argparse
import csv
import io
import json
import sys

SPECIALIZED_TYPES = {"iot", "iiot", "ot", "gfe", "ris", "test_equipment"}
TYPES = SPECIALIZED_TYPES | {"endpoint", "server", "network", "saas", "iaas", "vdi_client", "other"}
TREATMENT = {
    "CUI_ASSET": "Assessed against all Level 2 requirements; in inventory, SSP and scope diagram.",
    "SECURITY_PROTECTION": "Assessed against the requirements relevant to the security capability it provides.",
    "CRMA": "Documented in inventory, SSP and diagram; SSP reviewed, assessor may run a limited check.",
    "SPECIALIZED": "Documented in inventory, SSP and diagram, managed under risk-based policy; not assessed against other requirements.",
    "OUT_OF_SCOPE": "Not assessed; be ready to show it cannot process, store or transmit CUI.",
}
SEVERITY_ORDER = {"BLOCKER": 0, "HIGH": 1, "MEDIUM": 2}

SAMPLE = """asset,type,cui,security_function,separated,in_inventory,in_ssp,in_diagram,policy_ref,justification,provider,provider_is_csp,provider_data,fedramp,crm,vdi_kvm_only
eng-ws-01,endpoint,yes,no,no,yes,yes,yes,,,,,,,,
eng-ws-02,endpoint,yes,no,no,yes,no,yes,,,,,,,,
fileserver-cui,server,yes,no,no,yes,yes,yes,,,,,,,,
m365-gcc-high,saas,yes,no,no,yes,yes,yes,,,Microsoft,yes,cui,high,yes,
cad-vault,saas,yes,no,no,yes,yes,no,,,VaultCo,yes,cui,none,no,
siem,saas,no,yes,no,yes,yes,yes,,,LogCo,yes,spd,equivalent,yes,
edr-console,server,no,yes,no,yes,yes,yes,,,,,,,,
hr-laptop-07,endpoint,restricted,no,no,yes,yes,yes,,,,,,,,
cmm-machine,test_equipment,yes,no,no,yes,yes,yes,POL-OT-02,,,,,,,
lobby-kiosk,endpoint,no,no,no,yes,no,no,,,,,,,,
vdi-thin-client,vdi_client,no,no,no,yes,no,no,,,,,,,,yes
"""


def yes(v):
    return (v or "").strip().lower() in ("yes", "y", "true", "1")


def classify(r):
    t, cui = r["type"], r["cui"]
    if t in SPECIALIZED_TYPES and cui in ("yes", "restricted"):
        return "SPECIALIZED"
    if t == "vdi_client" and yes(r.get("vdi_kvm_only")):
        return "OUT_OF_SCOPE"
    if cui == "yes":
        return "CUI_ASSET"
    if yes(r.get("security_function")) or (r.get("provider_data") or "").strip().lower() == "spd":
        return "SECURITY_PROTECTION"
    if cui == "restricted":
        return "OUT_OF_SCOPE" if yes(r.get("separated")) else "CRMA"
    return "OUT_OF_SCOPE"


def analyse(text):
    reader = csv.DictReader(io.StringIO(text))
    need = {"asset", "type", "cui"}
    if not reader.fieldnames or not need <= set(reader.fieldnames):
        raise ValueError("inventory CSV needs at least columns asset, type, cui")
    assets, findings, seen = [], [], set()

    def add(sev, code, asset, detail):
        findings.append({"severity": sev, "code": code, "asset": asset, "detail": detail})

    for line, raw in enumerate(reader, start=2):
        r = {k: (v or "").strip() for k, v in raw.items() if k}
        name = r.get("asset", "")
        r["type"] = r.get("type", "").lower()
        r["cui"] = r.get("cui", "").lower()
        if not name:
            raise ValueError(f"line {line}: asset name is empty")
        if name in seen:
            raise ValueError(f"line {line}: asset '{name}' listed twice")
        seen.add(name)
        if r["type"] not in TYPES:
            raise ValueError(f"line {line}: type '{r['type']}' must be one of {', '.join(sorted(TYPES))}")
        if r["cui"] not in ("yes", "restricted", "no"):
            raise ValueError(f"line {line}: cui '{r['cui']}' must be yes, restricted or no")
        cat = classify(r)
        assets.append({"asset": name, "type": r["type"], "category": cat})
        in_scope = cat != "OUT_OF_SCOPE"
        if in_scope:
            if not yes(r.get("in_inventory")):
                add("BLOCKER", "NOT_IN_INVENTORY", name, "in-scope assets must be in the asset inventory (170.19(c), Table 3)")
            if not yes(r.get("in_ssp")):
                add("BLOCKER", "NOT_IN_SSP", name, "document how this asset is treated in the SSP (170.19(c), Table 3; CA.L2-3.12.4)")
            if not yes(r.get("in_diagram")):
                add("HIGH", "NOT_IN_DIAGRAM", name, "show it on the CMMC Assessment Scope network diagram")
        if cat in ("CRMA", "SPECIALIZED") and not r.get("policy_ref"):
            add("HIGH", "NO_POLICY", name,
                "name the policy or procedure that keeps CUI off it (CRMA) or manages its risk (specialized); "
                "without it the assessor may assess it as a CUI asset")
        if cat == "OUT_OF_SCOPE" and r["type"] != "vdi_client" and not yes(r.get("separated")) and not r.get("justification"):
            add("MEDIUM", "OOS_UNJUSTIFIED", name,
                "write down why it cannot process, store or transmit CUI, or separate it physically or logically")
        pdata = (r.get("provider_data") or "").lower()
        if r.get("provider") and pdata in ("cui", "spd"):
            if not yes(r.get("crm")):
                add("HIGH", "ESP_NO_CRM", name,
                    f"{r['provider']}: the SSP, service description and customer responsibility matrix must show "
                    "who does what (170.19(c)(2))")
            fed = (r.get("fedramp") or "unknown").lower()
            if pdata == "cui" and yes(r.get("provider_is_csp")):
                if fed in ("none", "unknown", ""):
                    add("BLOCKER", "CSP_NOT_FEDRAMP", name,
                        f"{r['provider']} holds CUI without FedRAMP Moderate (or higher) authorization or an equivalent "
                        "body of evidence (DFARS 252.204-7012(b)(2)(ii)(D)); move the CUI or get the evidence")
                elif fed == "equivalent":
                    add("MEDIUM", "FEDRAMP_EQUIVALENT", name,
                        f"{r['provider']}: keep the 3PAO-assessed body of evidence with all controls met; "
                        "the contractor answers for it (DoD CIO memo, Dec 2023)")
            elif pdata == "spd":
                add("MEDIUM", "SPD_PROVIDER_IN_SCOPE", name,
                    f"{r['provider']} holds only Security Protection Data; it is assessed as a Security Protection Asset, "
                    "cloud or not, and whatever its FedRAMP status (170.19(c)(2), Table 4)")
    findings.sort(key=lambda f: SEVERITY_ORDER[f["severity"]])
    counts = {c: sum(1 for a in assets if a["category"] == c) for c in TREATMENT}
    if any(f["severity"] == "BLOCKER" for f in findings):
        verdict = "BLOCKED"
    elif findings:
        verdict = "FINDINGS"
    else:
        verdict = "CLEAN"
    return {"verdict": verdict, "assets_total": len(assets), "counts": counts,
            "in_scope": len(assets) - counts["OUT_OF_SCOPE"], "treatment": TREATMENT,
            "assets": assets, "findings": findings}


def render(out):
    lines = [f"CMMC Level 2 scope: {out['verdict']}   {out['in_scope']} of {out['assets_total']} asset(s) in scope"]
    for cat, n in out["counts"].items():
        if n:
            names = ", ".join(a["asset"] for a in out["assets"] if a["category"] == cat)
            lines.append(f"  {cat:<20} {n:>3}  {names}")
    if out["findings"]:
        lines.append("")
    for f in out["findings"]:
        lines.append(f"[{f['severity']}] {f['code']} {f['asset']}: {f['detail']}")
    lines.append("\nThe C3PAO agrees the final scope at the start of the assessment.")
    return "\n".join(lines)


EXIT = {"CLEAN": 0, "FINDINGS": 2, "BLOCKED": 4}


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__.split("\n\n")[0],
                                epilog="Exit codes: 0 clean, 2 findings, 3 invalid input, 4 blocked.")
    p.add_argument("--inventory", help="asset inventory CSV")
    p.add_argument("--sample", action="store_true", help="run on a built-in example")
    p.add_argument("--output", choices=["text", "json"], default="text")
    p.add_argument("--json", action="store_true", help="shorthand for --output json")
    a = p.parse_args(argv)
    if a.json:
        a.output = "json"
    try:
        if a.sample:
            text = SAMPLE
        elif a.inventory:
            with open(a.inventory, newline="", encoding="utf-8-sig") as fh:
                text = fh.read()
        else:
            p.print_usage(sys.stderr)
            print("error: give --inventory FILE or --sample", file=sys.stderr)
            return 3
        out = analyse(text)
    except (OSError, ValueError) as e:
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

## scripts/sprs_score.py (inlined — save as sprs_score.py to run)

```python
#!/usr/bin/env python3
"""Score a CMMC Level 2 self-assessment and say whether it can reach Conditional or Final status.

Scoring follows 32 CFR 170.24(c)(2): start at 110 (one per NIST SP 800-171
Rev 2 requirement) and subtract 5, 3 or 1 for each requirement NOT MET. Two
requirements take partial credit: IA.L2-3.5.3 (MFA) and SC.L2-3.13.11
(FIPS-validated encryption) each cost 3 when PARTIAL and 5 when NOT MET.
CA.L2-3.12.4 (the System Security Plan) carries no points: without a current
SSP the assessment cannot be completed at all. The same score is what a Basic
self-assessment reports to SPRS under DFARS 252.204-7019/7020.

Conditional status (32 CFR 170.21(a)(2)) needs score/110 >= 0.8 (88 or more)
and every NOT MET requirement POA&M-eligible: worth 1 point, not one of the
six that can never be deferred (AC.L2-3.1.20, AC.L2-3.1.22, CA.L2-3.12.4,
PE.L2-3.10.3, PE.L2-3.10.4, PE.L2-3.10.5), with one exception: SC.L2-3.13.11
PARTIAL (encryption used, not FIPS-validated) may go on the POA&M at 3 points.

Verdicts
  FINAL_ELIGIBLE        110 of 110, nothing to defer                      exit 0
  CONDITIONAL_ELIGIBLE  88+ and every gap POA&M-eligible; 180 days to close exit 2
  NOT_ELIGIBLE          under 88, or a gap that cannot be deferred        exit 4
  BLOCKED_NO_SSP        CA.L2-3.12.4 not met: no assessment can finish    exit 4

Input CSV columns: requirement_id, status, justification (optional), evidence (optional)
  requirement_id  AC.L2-3.1.1 or 3.1.1
  status          MET | NOT_MET | NA | PARTIAL  (PARTIAL only for 3.5.3 and 3.13.11)
  justification   required for NA; an NA the assessor rejects becomes NOT MET
Every one of the 110 requirements must appear exactly once. A requirement you
have not assessed is not MET: the script refuses to guess it.

Deterministic, stdlib only, no network. Not an assessment: a C3PAO or DIBCAC
assessor decides MET, and only the Affirming Official affirms in SPRS.

Exit codes:
    0  FINAL_ELIGIBLE
    2  CONDITIONAL_ELIGIBLE
    3  invalid input
    4  NOT_ELIGIBLE or BLOCKED_NO_SSP
"""

import argparse
import csv
import io
import json
import sys

# (family, requirement number, points, short title). Points per 32 CFR 170.24(c)(2)(i)(B);
# 3.5.3 and 3.13.11 are variable (3 partial / 5 not met), 3.12.4 is unscored.
REQUIREMENTS = [
    ("AC", "3.1.1", 5, "Limit system access to authorized users, processes and devices"),
    ("AC", "3.1.2", 5, "Limit access to permitted transactions and functions"),
    ("AC", "3.1.3", 1, "Control the flow of CUI per approved authorizations"),
    ("AC", "3.1.4", 1, "Separate duties to reduce collusion risk"),
    ("AC", "3.1.5", 3, "Least privilege, including for privileged accounts"),
    ("AC", "3.1.6", 1, "Use non-privileged accounts for non-security functions"),
    ("AC", "3.1.7", 1, "Prevent non-privileged users running privileged functions; audit them"),
    ("AC", "3.1.8", 1, "Limit unsuccessful logon attempts"),
    ("AC", "3.1.9", 1, "Privacy and security notices consistent with CUI rules"),
    ("AC", "3.1.10", 1, "Session lock with pattern-hiding display"),
    ("AC", "3.1.11", 1, "Terminate user sessions after a defined condition"),
    ("AC", "3.1.12", 5, "Monitor and control remote access sessions"),
    ("AC", "3.1.13", 5, "Cryptographic protection of remote access sessions"),
    ("AC", "3.1.14", 1, "Route remote access through managed access control points"),
    ("AC", "3.1.15", 1, "Authorize remote privileged commands and security information access"),
    ("AC", "3.1.16", 5, "Authorize wireless access before connection"),
    ("AC", "3.1.17", 5, "Protect wireless access with authentication and encryption"),
    ("AC", "3.1.18", 5, "Control connection of mobile devices"),
    ("AC", "3.1.19", 3, "Encrypt CUI on mobile devices and platforms"),
    ("AC", "3.1.20", 1, "Verify and control connections to external systems"),
    ("AC", "3.1.21", 1, "Limit portable storage use on external systems"),
    ("AC", "3.1.22", 1, "Control CUI posted on publicly accessible systems"),
    ("AT", "3.2.1", 5, "Security awareness of risks for managers, admins and users"),
    ("AT", "3.2.2", 5, "Train personnel for their security duties"),
    ("AT", "3.2.3", 1, "Insider threat awareness training"),
    ("AU", "3.3.1", 5, "Create and retain audit logs to monitor and investigate"),
    ("AU", "3.3.2", 3, "Trace actions to individual users"),
    ("AU", "3.3.3", 1, "Review and update logged events"),
    ("AU", "3.3.4", 1, "Alert on audit logging process failure"),
    ("AU", "3.3.5", 5, "Correlate audit review, analysis and reporting"),
    ("AU", "3.3.6", 1, "Audit record reduction and report generation"),
    ("AU", "3.3.7", 1, "Synchronize system clocks to an authoritative source"),
    ("AU", "3.3.8", 1, "Protect audit information and tools"),
    ("AU", "3.3.9", 1, "Limit audit logging management to a subset of privileged users"),
    ("CM", "3.4.1", 5, "Baseline configurations and inventories"),
    ("CM", "3.4.2", 5, "Enforce security configuration settings"),
    ("CM", "3.4.3", 1, "Track, review, approve and log changes"),
    ("CM", "3.4.4", 1, "Analyze security impact of changes"),
    ("CM", "3.4.5", 5, "Physical and logical access restrictions for changes"),
    ("CM", "3.4.6", 5, "Least functionality: essential capabilities only"),
    ("CM", "3.4.7", 5, "Restrict nonessential programs, ports, protocols and services"),
    ("CM", "3.4.8", 5, "Application blacklisting or whitelisting policy"),
    ("CM", "3.4.9", 1, "Control and monitor user-installed software"),
    ("IA", "3.5.1", 5, "Identify users, processes and devices"),
    ("IA", "3.5.2", 5, "Authenticate users, processes and devices"),
    ("IA", "3.5.3", 5, "Multifactor authentication for local/network privileged and network access"),
    ("IA", "3.5.4", 1, "Replay-resistant authentication for network access"),
    ("IA", "3.5.5", 1, "Prevent identifier reuse for a defined period"),
    ("IA", "3.5.6", 1, "Disable identifiers after a defined inactivity period"),
    ("IA", "3.5.7", 1, "Minimum password complexity and change of characters"),
    ("IA", "3.5.8", 1, "Prohibit password reuse for a number of generations"),
    ("IA", "3.5.9", 1, "Temporary passwords with immediate change"),
    ("IA", "3.5.10", 5, "Store and transmit only cryptographically protected passwords"),
    ("IA", "3.5.11", 1, "Obscure authentication feedback"),
    ("IR", "3.6.1", 5, "Operational incident-handling capability"),
    ("IR", "3.6.2", 5, "Track, document and report incidents"),
    ("IR", "3.6.3", 1, "Test the incident response capability"),
    ("MA", "3.7.1", 3, "Perform maintenance"),
    ("MA", "3.7.2", 5, "Control maintenance tools, techniques and personnel"),
    ("MA", "3.7.3", 1, "Sanitize equipment removed for off-site maintenance"),
    ("MA", "3.7.4", 3, "Check maintenance media for malicious code"),
    ("MA", "3.7.5", 5, "MFA for nonlocal maintenance; terminate when done"),
    ("MA", "3.7.6", 1, "Supervise maintenance personnel without access authorization"),
    ("MP", "3.8.1", 3, "Protect system media containing CUI"),
    ("MP", "3.8.2", 3, "Limit access to CUI on media to authorized users"),
    ("MP", "3.8.3", 5, "Sanitize or destroy media before disposal or reuse"),
    ("MP", "3.8.4", 1, "Mark media with CUI markings and distribution limits"),
    ("MP", "3.8.5", 1, "Control access to and accountability for media in transport"),
    ("MP", "3.8.6", 1, "Cryptographically protect CUI on digital media in transport"),
    ("MP", "3.8.7", 5, "Control removable media on system components"),
    ("MP", "3.8.8", 3, "Prohibit portable storage with no identifiable owner"),
    ("MP", "3.8.9", 1, "Protect confidentiality of backup CUI"),
    ("PS", "3.9.1", 3, "Screen individuals before authorizing access"),
    ("PS", "3.9.2", 5, "Protect CUI during terminations and transfers"),
    ("PE", "3.10.1", 5, "Limit physical access to authorized individuals"),
    ("PE", "3.10.2", 5, "Protect and monitor the physical facility"),
    ("PE", "3.10.3", 1, "Escort and monitor visitors"),
    ("PE", "3.10.4", 1, "Keep audit logs of physical access"),
    ("PE", "3.10.5", 1, "Control and manage physical access devices"),
    ("PE", "3.10.6", 1, "Safeguard CUI at alternate work sites"),
    ("RA", "3.11.1", 3, "Periodically assess risk"),
    ("RA", "3.11.2", 5, "Scan for vulnerabilities periodically and when new ones are identified"),
    ("RA", "3.11.3", 1, "Remediate vulnerabilities per risk assessments"),
    ("CA", "3.12.1", 5, "Periodically assess security controls"),
    ("CA", "3.12.2", 3, "Plans of action to correct deficiencies"),
    ("CA", "3.12.3", 5, "Monitor security controls on an ongoing basis"),
    ("CA", "3.12.4", 0, "Develop, document and update the System Security Plan"),
    ("SC", "3.13.1", 5, "Monitor, control and protect communications at boundaries"),
    ("SC", "3.13.2", 5, "Architectural designs and engineering principles for security"),
    ("SC", "3.13.3", 1, "Separate user functionality from system management"),
    ("SC", "3.13.4", 1, "Prevent unauthorized information transfer via shared resources"),
    ("SC", "3.13.5", 5, "Subnetworks for publicly accessible components"),
    ("SC", "3.13.6", 5, "Deny network traffic by default, permit by exception"),
    ("SC", "3.13.7", 1, "Prevent split tunneling for remote devices"),
    ("SC", "3.13.8", 3, "Cryptographic protection of CUI in transmission"),
    ("SC", "3.13.9", 1, "Terminate network connections at session end or inactivity"),
    ("SC", "3.13.10", 1, "Establish and manage cryptographic keys"),
    ("SC", "3.13.11", 5, "FIPS-validated cryptography protecting CUI"),
    ("SC", "3.13.12", 1, "Prohibit remote activation of collaborative computing devices"),
    ("SC", "3.13.13", 1, "Control and monitor mobile code"),
    ("SC", "3.13.14", 1, "Control and monitor VoIP"),
    ("SC", "3.13.15", 5, "Protect authenticity of communications sessions"),
    ("SC", "3.13.16", 1, "Protect CUI at rest"),
    ("SI", "3.14.1", 5, "Identify, report and correct system flaws in time"),
    ("SI", "3.14.2", 5, "Malicious code protection at designated locations"),
    ("SI", "3.14.3", 5, "Monitor security alerts and advisories and act on them"),
    ("SI", "3.14.4", 5, "Update malicious code protection when new releases are available"),
    ("SI", "3.14.5", 3, "Periodic and real-time scans of files from external sources"),
    ("SI", "3.14.6", 5, "Monitor systems and traffic to detect attacks"),
    ("SI", "3.14.7", 3, "Identify unauthorized use of systems"),
]
PARTIAL_POINTS = {"3.5.3": 3, "3.13.11": 3}
NEVER_ON_POAM = {"3.1.20", "3.1.22", "3.12.4", "3.10.3", "3.10.4", "3.10.5"}
SSP = "3.12.4"
MAX_SCORE = 110
CONDITIONAL_MIN = 88  # 0.8 x 110, 32 CFR 170.21(a)(2)(i)
STATUSES = {"MET", "NOT_MET", "NA", "PARTIAL"}

BY_NUMBER = {num: (fam, num, pts, title) for fam, num, pts, title in REQUIREMENTS}

SAMPLE = """requirement_id,status,justification,evidence
""" + "".join(
    f"{fam}.L2-{num},{'MET'},,\n" for fam, num, _, _ in REQUIREMENTS
    if num not in {"3.1.20", "3.3.4", "3.5.3", "3.13.11", "3.10.6", "3.13.14", "3.4.9"}
) + """AC.L2-3.1.20,MET,,
AU.L2-3.3.4,NOT_MET,,SIEM alerting on log pipeline failure not configured
IA.L2-3.5.3,PARTIAL,,MFA on VPN and admin accounts only; not on general network logons
SC.L2-3.13.11,PARTIAL,,BitLocker in non-FIPS mode on engineering laptops
PE.L2-3.10.6,NA,No alternate work sites: remote work prohibited for CUI by policy SEC-04,
SC.L2-3.13.14,NA,,
CM.L2-3.4.9,NOT_MET,,No control over user-installed software on CAD workstations
"""


def ident(fam, num):
    return f"{fam}.L2-{num}"


def normalize_id(raw):
    raw = (raw or "").strip()
    num = raw.split("-", 1)[1] if "-" in raw else raw
    num = num.strip()
    return num if num in BY_NUMBER else None


def deduction(num, status):
    pts = BY_NUMBER[num][2]
    if status in ("MET", "NA"):
        return 0
    if status == "PARTIAL":
        return PARTIAL_POINTS[num]
    return pts


def poam_eligible(num, status, ded):
    if num in NEVER_ON_POAM:
        return False, "never permitted on a POA&M (32 CFR 170.21(a)(2)(iii))"
    if num == "3.13.11" and status == "PARTIAL":
        return True, "encryption used but not FIPS-validated: the one 3-point exception (170.21(a)(2)(ii))"
    if ded <= 1:
        return True, "1-point requirement"
    return False, f"worth {ded} points: only 1-point requirements may be deferred (170.21(a)(2)(ii))"


def parse(text):
    reader = csv.DictReader(io.StringIO(text))
    if not reader.fieldnames or "requirement_id" not in reader.fieldnames or "status" not in reader.fieldnames:
        raise ValueError("CSV needs columns requirement_id and status")
    rows, errors, seen = {}, [], {}
    for line, r in enumerate(reader, start=2):
        num = normalize_id(r.get("requirement_id"))
        status = (r.get("status") or "").strip().upper().replace(" ", "_").replace("NOTMET", "NOT_MET")
        if status == "N/A":
            status = "NA"
        if num is None:
            errors.append(f"line {line}: unknown requirement '{r.get('requirement_id')}' (not one of the 110 Level 2 requirements)")
            continue
        if num in seen:
            errors.append(f"line {line}: {ident(BY_NUMBER[num][0], num)} listed twice (first on line {seen[num]})")
            continue
        if status not in STATUSES:
            errors.append(f"line {line}: status '{r.get('status')}' must be MET, NOT_MET, NA or PARTIAL")
            continue
        if status == "PARTIAL" and num not in PARTIAL_POINTS:
            errors.append(f"line {line}: PARTIAL only exists for IA.L2-3.5.3 and SC.L2-3.13.11; "
                          f"{ident(BY_NUMBER[num][0], num)} is MET or NOT_MET")
            continue
        if status == "NA" and num == SSP:
            errors.append(f"line {line}: the System Security Plan (CA.L2-3.12.4) cannot be NA")
            continue
        seen[num] = line
        rows[num] = {"status": status, "justification": (r.get("justification") or "").strip(),
                     "evidence": (r.get("evidence") or "").strip()}
    missing = [ident(f, n) for f, n, _, _ in REQUIREMENTS if n not in rows and n not in seen]
    if missing and len(missing) < MAX_SCORE:
        errors.append(f"{len(missing)} requirement(s) missing; an unassessed requirement is not MET: "
                      + ", ".join(missing[:12]) + (" ..." if len(missing) > 12 else ""))
    return rows, errors


def score(rows):
    results, findings = [], []
    total = MAX_SCORE
    by_family = {}
    for fam, num, pts, title in REQUIREMENTS:
        r = rows[num]
        ded = deduction(num, r["status"])
        total -= ded
        fam_entry = by_family.setdefault(fam, {"requirements": 0, "not_met": 0, "deducted": 0})
        fam_entry["requirements"] += 1
        fam_entry["deducted"] += ded
        entry = {"id": ident(fam, num), "title": title, "status": r["status"],
                 "points": pts if num not in PARTIAL_POINTS else "3/5", "deduction": ded}
        if r["status"] in ("NOT_MET", "PARTIAL") or (num == SSP and r["status"] == "NOT_MET"):
            fam_entry["not_met"] += 1
            ok, why = poam_eligible(num, r["status"], ded)
            entry["poam_eligible"] = ok
            entry["poam_reason"] = why
            if r["evidence"]:
                entry["note"] = r["evidence"]
        if r["status"] == "NA" and not r["justification"]:
            findings.append({"severity": "HIGH", "code": "NA_WITHOUT_JUSTIFICATION", "id": entry["id"],
                             "detail": "NA counts as MET only if the assessor accepts the reason; write it in the SSP"})
        results.append(entry)
    return total, results, by_family, findings


def verdict(total, results):
    gaps = [r for r in results if r["status"] in ("NOT_MET", "PARTIAL")]
    ssp_missing = any(r["id"].endswith(SSP) and r["status"] == "NOT_MET" for r in results)
    blocking = [g for g in gaps if not g["poam_eligible"]]
    if ssp_missing:
        return "BLOCKED_NO_SSP", gaps, blocking
    if not gaps:
        return "FINAL_ELIGIBLE", gaps, blocking
    if total >= CONDITIONAL_MIN and not blocking:
        return "CONDITIONAL_ELIGIBLE", gaps, blocking
    return "NOT_ELIGIBLE", gaps, blocking


def build(text):
    rows, errors = parse(text)
    if errors:
        return None, errors
    total, results, by_family, findings = score(rows)
    v, gaps, blocking = verdict(total, results)
    # Fixing a blocking gap restores its deduction; the score after fixing all of them
    # is the best score reachable with only POA&M-eligible gaps left open.
    after_blockers = total + sum(g["deduction"] for g in blocking)
    out = {
        "verdict": v,
        "score": total,
        "max_score": MAX_SCORE,
        "conditional_minimum": CONDITIONAL_MIN,
        "counts": {s: sum(1 for r in results if r["status"] == s) for s in ("MET", "NOT_MET", "PARTIAL", "NA")},
        "fix_before_assessment": sorted(
            [{"id": g["id"], "title": g["title"], "deduction": g["deduction"], "reason": g["poam_reason"]} for g in blocking],
            key=lambda g: -g["deduction"]),
        "poam_candidates": [{"id": g["id"], "title": g["title"], "deduction": g["deduction"]}
                            for g in gaps if g["poam_eligible"]],
        "score_after_fixing_blockers": after_blockers,
        "points_short_of_conditional": max(0, CONDITIONAL_MIN - after_blockers),
        "families": by_family,
        "findings": findings,
        "requirements": results,
    }
    return out, []


def render(out):
    lines = [f"CMMC Level 2 score: {out['score']} / {out['max_score']}   verdict: {out['verdict']}",
             "  MET {MET} · NOT_MET {NOT_MET} · PARTIAL {PARTIAL} · NA {NA}".format(**out["counts"])]
    if out["verdict"] == "BLOCKED_NO_SSP":
        lines.append("  No current System Security Plan (CA.L2-3.12.4): the assessment cannot be completed (32 CFR 170.24(c)(2)(ii)).")
    if out["fix_before_assessment"]:
        lines.append("\nFix before any assessment (cannot be deferred to a POA&M):")
        for g in out["fix_before_assessment"]:
            lines.append(f"  -{g['deduction']:<2} {g['id']:<14} {g['title']}  [{g['reason']}]")
    if out["poam_candidates"]:
        lines.append("\nMay go on a POA&M (closeout within 180 days of the Conditional status date):")
        for g in out["poam_candidates"]:
            lines.append(f"  -{g['deduction']:<2} {g['id']:<14} {g['title']}")
    if out["verdict"] == "NOT_ELIGIBLE":
        lines.append(f"\nAfter fixing every blocker the score would be {out['score_after_fixing_blockers']}"
                     + (f", still {out['points_short_of_conditional']} short of {out['conditional_minimum']}."
                        if out["points_short_of_conditional"] else f", enough for Conditional status."))
    for f in out["findings"]:
        lines.append(f"\n[{f['severity']}] {f['code']} {f['id']}: {f['detail']}")
    lines.append("\nNot an assessment. An assessor decides MET; the Affirming Official affirms in SPRS.")
    return "\n".join(lines)


EXIT = {"FINAL_ELIGIBLE": 0, "CONDITIONAL_ELIGIBLE": 2, "NOT_ELIGIBLE": 4, "BLOCKED_NO_SSP": 4}


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__.split("\n\n")[0],
                                epilog="Exit codes: 0 final-eligible, 2 conditional-eligible, 3 invalid input, 4 not eligible or blocked.")
    p.add_argument("--assessment", help="CSV of all 110 requirements with status")
    p.add_argument("--sample", action="store_true", help="run on a built-in example")
    p.add_argument("--output", choices=["text", "json"], default="text")
    p.add_argument("--json", action="store_true", help="shorthand for --output json")
    a = p.parse_args(argv)
    if a.json:
        a.output = "json"
    if a.sample:
        text = SAMPLE
    elif a.assessment:
        try:
            with open(a.assessment, newline="", encoding="utf-8-sig") as fh:
                text = fh.read()
        except OSError as e:
            print(f"error: {e}", file=sys.stderr)
            return 3
    else:
        p.print_usage(sys.stderr)
        print("error: give --assessment FILE or --sample", file=sys.stderr)
        return 3
    try:
        out, errors = build(text)
    except ValueError as e:
        errors, out = [str(e)], None
    if errors:
        if a.output == "json":
            print(json.dumps({"verdict": "INVALID_INPUT", "errors": errors}, indent=2))
        else:
            print("Invalid input:\n  " + "\n  ".join(errors), file=sys.stderr)
        return 3
    print(json.dumps(out, indent=2) if a.output == "json" else render(out))
    return EXIT[out["verdict"]]


if __name__ == "__main__":
    sys.exit(main())
```
