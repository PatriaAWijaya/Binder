---
name: dora-readiness
description: "Use when a bank, payment or e-money institution, investment firm, insurer, crypto-asset service provider or fund manager in the EU faces DORA (Regulation 2022/2554, Digital Operational Resilience Act) - is an ICT outage or cyber incident major, when the initial (4h/24h), intermediate (72h) and final reports are due, the register of information, or ICT or cloud contracts missing audit rights, exit plans or other Article 30 terms. Three deterministic scripts with cited articles."
argument-hint: "[entities CSV | ICT incident log CSV | register of information CSV]"
license: MIT
metadata:
  version: 1.0.0
  build_pattern: "Three deterministic stdlib scripts with blocking exit codes (Art 2 scope + simplified framework + CTPP check, major-incident classifier with the RTS 2025/301 clock, register of information and Art 30 contract check); rules from Regulation (EU) 2022/2554, Delegated Regulations (EU) 2024/1772 and 2025/301, Implementing Regulation (EU) 2024/2956"
  distinct_from: "nis2-readiness (non-financial entities; DORA is lex specialis); vpe-advisor (DORA DevOps delivery metrics, a different DORA); information-security-manager-iso27001 (management system); cra-readiness (products)"
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `references/major_incident_reporting.md`
- `references/scope_and_proportionality.md`
- `references/third_party_register_and_contracts.md`
- `assets/entities.example.csv`
- `assets/incidents.example.csv`
- `assets/major_incident_runbook.md`
- `assets/register.example.csv`
- `scripts/dora_incident_classifier.py`
- `scripts/dora_scope_check.py`
- `scripts/register_of_information_check.py`

Save the scripts together in one folder before running them.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.



References to other skills (paths starting with `../` or naming another skill) are left as written; they resolve to that skill's own staged file in the catalog.


# DORA Readiness

> **Portability:** 3 stdlib scripts, no network, nothing submitted anywhere. Fill CSVs, run, keep the output as evidence.
> **Not legal advice.** Your competent authority supervises; national transposition choices (e.g. CSIRT copies) vary.

DORA has applied since 17 January 2025 to 20 types of financial entity and to
the ICT providers that serve them. Supervisors first asked for two things: the
register of information and major-incident reports. Teams fail in predictable
ways: they classify on gut feeling instead of the RTS thresholds, start the
4-hour clock at awareness instead of at classification, miss recurring incidents
that are major together, and sign cloud contracts for critical functions with no
audit right or exit plan.

## Workflow

```bash
# 1 - Scope: full regime, simplified (Art 16), excluded, or ICT provider?
python3 the `scripts/dora_scope_check.py` section below --entities assets/entities.example.csv
# 2 - Incidents: which are major, which report is due, is any overdue?
python3 the `scripts/dora_incident_classifier.py` section below --incidents assets/incidents.example.csv --entity credit-institution
# 3 - Third parties: does the register and every contract hold up?
python3 the `scripts/register_of_information_check.py` section below --register assets/register.example.csv
```

Run step 2 first whenever an ICT incident is live. `--list-types`,
`--list-exemptions`, `--list-simplified` and `--list-terms` print the Art 2
entity types, exclusions, Art 16 cases and the Art 30 contract terms.

## How an incident becomes major (RTS 2024/1772 Art 8)

It affects **critical services** (Art 6) **and** either a successful malicious
unauthorised access that may cause data loss, **or** two of: clients (>10%,
>100 000, >30% counterparts, >10% transactions, or relevant clients),
reputation, duration (>24 h, or >2 h down on a critical function), two Member
States, data impact, economic loss >EUR 100 000. Incidents with the same root
cause, at least twice in six months, that meet this together are one major
incident (Art 8(2)).

## The gates block on (exit 4)

1. An entity type DORA does not list, or no type at all (Art 2(1)).
2. A report past its deadline: initial 4 h after classification and no later than 24 h after awareness; intermediate 72 h after the initial; final one month after the last intermediate (RTS 2025/301 Art 5).
3. A contract for a critical or important function missing an Art 30(3) term or an exit plan (Art 28(8)), or a contract never assessed for criticality.

## Hard rules

- **Classify against the thresholds, write the classification time down.** It starts the 4-hour clock.
- **Weekend relief is narrow.** Noon of the next working day applies, but not to initial and intermediate reports of credit institutions, CCPs, trading venues or NIS2-identified entities (Art 5(5)): pass `--entity`.
- **Late still owes the report, and the warning.** Tell the authority before a deadline passes (Art 5(3)).
- **Clients hear from you.** If their financial interests are hit, inform them without undue delay (DORA Art 19(3)).
- **Microenterprises and Art 16 entities** skip the recurring check, not the reporting.
- **Never submit for the user.** The scripts prepare; a named person files with the competent authority.

## Scripts

| Script | Role | Exit codes |
|---|---|---|
| the `scripts/dora_scope_check.py` section below | Entity type (Art 2(1)(a)-(u)), exclusions (Art 2(3)), simplified framework (Art 16), microenterprise, NIS2 overlap, CTPP (Arts 31-35) | 0 · 2 findings · 3 bad input · 4 unplaced |
| the `scripts/dora_incident_classifier.py` section below | Art 6/8/9 classification, recurring incidents, initial / intermediate / final deadlines, weekend rule, client notice | 0 on time · 2 open · 3 · 4 overdue |
| the `scripts/register_of_information_check.py` section below | LEI, criticality, Art 30(2) and 30(3) terms, exit plan (Art 28(8)), risk assessment (Art 28(4)), concentration and third country (Art 29) | 0 clean · 2 gaps · 3 · 4 blocked |

All support `--help`, `--sample` and `--output json`.

## References and assets

- the `references/scope_and_proportionality.md` section below — entity types, exclusions, simplified framework, CTPP oversight, NIS2 overlap (6 sources)
- the `references/major_incident_reporting.md` section below — classification criteria, thresholds, deadlines, report content, client notice (6 sources)
- the `references/third_party_register_and_contracts.md` section below — register of information, Art 30 terms, exit plans, concentration risk (6 sources)
- the `assets/major_incident_runbook.md` section below — classification record and reporting timeline
- the `assets/entities.example.csv` section below, the `assets/incidents.example.csv` section below, the `assets/register.example.csv` section below — input formats

## references/major_incident_reporting.md (inlined)

# DORA major ICT-related incidents: classification and reporting

> Rules last verified 2026-11-26 (2025/532, CTPP list and pending amendments added; in-force rules unchanged since 2026-11-17) against the EUR-Lex texts cited below. Re-check before relying on a deadline or threshold.

Confidence: 🟢 legal text · 🟡 ESA guidance or Q&A · 🔴 our reading, check with counsel

## Classification (Delegated Regulation 2024/1772)

**Critical services affected (Art 6)** is the gate: the incident affects ICT
services supporting critical or important functions, or financial services
requiring authorisation, registration or supervision, or is a successful,
malicious and unauthorised access to network and information systems. 🟢

**Major (Art 8(1))** = critical services affected **and** either 🟢

- (a) a successful, malicious, unauthorised access that may result in data losses (Art 9(5)(b)); or
- (b) two or more of the other thresholds:

| Criterion | Threshold | Article |
|---|---|---|
| Clients, counterparts, transactions | >10% of clients using the service, or >100 000 clients, or >30% of counterparts, or >10% of daily average transactions by number or value, or relevant clients or counterparts affected | 🟢 Art 9(1) |
| Reputational impact | media coverage, repeated complaints, regulatory requirements missed, or likely client loss | 🟢 Art 9(2) |
| Duration and downtime | >24 h, or >2 h downtime of a service supporting a critical or important function | 🟢 Art 9(3) |
| Geographical spread | material impact in two or more Member States | 🟢 Art 9(4) |
| Data losses | adverse impact on availability, authenticity, integrity or confidentiality | 🟢 Art 9(5)(a) |
| Economic impact | costs and losses above EUR 100 000 | 🟢 Art 9(6) |

**Recurring (Art 8(2)):** incidents that are not major alone but occurred at
least twice in six months with the same apparent root cause, and together meet
Art 8(1), are one major incident. Check monthly. Not for microenterprises or
Art 16 entities. 🟢

## Deadlines (Delegated Regulation 2025/301 Art 5)

| Report | Deadline | |
|---|---|---|
| Initial notification | within 4 h of classifying the incident as major, and no later than 24 h after becoming aware of it | 🟢 Art 5(1)(a) |
| — if classified more than 24 h after awareness | 4 h after classification | 🟢 Art 5(2) |
| Intermediate report | within 72 h of the initial notification; updated when status changes and when regular activities are recovered | 🟢 Art 5(1)(b) |
| Final report | within one month of the latest updated intermediate report | 🟢 Art 5(1)(c) |

- **Can't make it?** Tell the competent authority before the deadline, with reasons. 🟢 Art 5(3)
- **Weekends and bank holidays:** submit by noon of the next working day. 🟢 Art 5(4)
- **Except** initial and intermediate reports of credit institutions, CCPs, trading venues, and entities identified as NIS2 essential or important. 🟢 Art 5(5) The authority can extend this. 🟢 Art 5(6)

Report formats: the ITS standard forms. 🟢 Implementing Regulation (EU) 2025/302

## Around the report

- **Clients:** where a major incident affects their financial interests, inform them without undue delay of the incident and the measures taken. 🟢 DORA Art 19(3)
- **Significant cyber threats** may be notified voluntarily. 🟢 DORA Art 19(2)
- **Outsourced reporting** to a third party is allowed; responsibility stays with the entity. 🟢 DORA Art 19(5)
- **Payment-related incidents** of credit, payment, e-money and AIS institutions are reported under DORA, no longer PSD2 Art 96. 🟢 DORA Art 23 and Directive 2022/2556

## Pending change: Digital Omnibus (not in force)

The Digital Omnibus (COM(2025) 837) would rewrite DORA Art 19(1)-(2) so major
incident reports reach the competent authority "with the support of" a national
single entry point (Council mandate, 21 Oct 2026). Content and time limits in
Delegated Regulation 2025/301 are not amended 🟡 (regreportingdesk.com,
Nov 2026). Not adopted; Parliament has not voted. Report as above until it is.

## What the classifier will not decide

Whether a service supports a critical or important function is your
assessment (DORA Art 3(22)); the script takes it as input. Reputational impact
and "relevant clients" are judgment calls the script records, not makes. 🔴

## Sources

1. Regulation (EU) 2022/2554, Arts 17-23 — https://eur-lex.europa.eu/eli/reg/2022/2554/oj
2. Commission Delegated Regulation (EU) 2024/1772 (classification) — https://eur-lex.europa.eu/eli/reg_del/2024/1772/oj
3. Commission Delegated Regulation (EU) 2025/301 (content and time limits) — https://eur-lex.europa.eu/eli/reg_del/2025/301/oj
4. Commission Implementing Regulation (EU) 2025/302 (forms and templates) — https://eur-lex.europa.eu/eli/reg_impl/2025/302/oj
5. Directive (EU) 2022/2556 — https://eur-lex.europa.eu/eli/dir/2022/2556/oj
6. EBA, DORA incident reporting pages 🟡 — https://www.eba.europa.eu/
7. Digital Omnibus COM(2025) 837, Council mandate 21 Oct 2026, as summarised by regreportingdesk.com (Nov 2026) — secondary

## references/scope_and_proportionality.md (inlined)

# DORA scope, proportionality and ICT provider oversight

> Rules last verified 2026-11-26 (2025/532, CTPP list and pending amendments added; in-force rules unchanged since 2026-11-17) against the EUR-Lex texts cited below. Re-check before relying on a deadline or threshold.

From Regulation (EU) 2022/2554 (DORA) unless marked otherwise. Applies from
**17 January 2025** (Art 64).

Confidence: 🟢 legal text · 🟡 ESA guidance or Q&A (official, non-binding) · 🔴 our reading, check with counsel

## Who is in (Art 2(1))

Twenty types of financial entity, (a) to (t): credit institutions, payment
institutions (incl. PSD2-exempt), account information service providers,
e-money institutions (incl. exempt), investment firms, crypto-asset service
providers and issuers of asset-referenced tokens, CSDs, CCPs, trading venues,
trade repositories, AIFMs, UCITS management companies, data reporting service
providers, insurance and reinsurance undertakings, insurance intermediaries,
IORPs, credit rating agencies, critical benchmark administrators,
crowdfunding service providers, securitisation repositories. Point (u) adds ICT
third-party service providers. 🟢 Art 2(1)

## Who is out (Art 2(3))

AIFMs under Art 3(2) AIFMD; small insurers under Art 4 Solvency II; IORPs with
15 or fewer members in total; persons exempt under MiFID II Arts 2-3;
insurance intermediaries that are micro, small or medium-sized; post-office
giro institutions. 🟢 Art 2(3)(a)-(f)

## Simplified ICT risk management framework (Art 16)

Small and non-interconnected investment firms, PSD2-exempt payment
institutions, CRD-exempt credit institutions (if the Member State did not
apply Art 2(4)), exempt e-money institutions and small IORPs apply Art 16
instead of Arts 5-15. They still report major incidents (Art 19), keep a
register and meet Art 30. 🟢 Art 16(1) · 🔴 on what remains

Microenterprises get lighter rules in several provisions (for example no
recurring-incident check), not an exemption. 🟢 RTS 2024/1772 Art 8(2) · 🔴 check each article for its microenterprise carve-out

## NIS2 overlap

DORA is lex specialis to NIS2 for financial entities: its ICT risk management
and incident reporting replace NIS2 Arts 21 and 23. 🟢 DORA Art 1(2); NIS2 Art 4.
Member States may still require copies of DORA reports to the NIS2 CSIRT. 🟢 DORA Art 19(1).
Entities identified as NIS2 essential or important lose weekend relief for
initial and intermediate reports. 🟢 RTS 2025/301 Art 5(5)

## Critical ICT third-party service providers (Arts 31-44)

- The ESAs designate CTPPs on criteria such as systemic impact and substitutability. 🟢 Art 31(2). The first list was published on **18 November 2025** 🟢 (ESMA/ESAs joint press release); secondary sources count 19 providers, including AWS, Google Cloud, Microsoft, Oracle, SAP, IBM and several telecoms and IT-services groups 🟡 (verify against the ESAs' published list PDF). The ESAs' 2027 work programme includes updating the list 🟡, so check it at each register refresh.
- Designation does not change the financial entity's own Art 28-30 duties: a CTPP contract still needs every Art 30 term and an exit plan. 🟢 Art 28(1); DLA Piper, 20 Nov 2025 🟡
- A financial entity may use a CTPP established in a third country only if that provider sets up an EU subsidiary within 12 months of designation. 🟢 Art 31(12). For the November 2025 designations that window closes around November 2026 🔴 (sources disagree on whether it runs from each decision date or from publication); ask your provider for its EU subsidiary now.
- The Lead Overseer can impose periodic penalty payments of up to 1% of the provider's average daily worldwide turnover, for at most six months. 🟢 Art 35(7)-(8)

## Threat-led penetration testing

Entities identified by their competent authority run TLPT at least every three
years, following TIBER-EU-aligned RTS. 🟢 Art 26(1), 26(8)

## Sources

1. Regulation (EU) 2022/2554 (DORA) — https://eur-lex.europa.eu/eli/reg/2022/2554/oj
2. Directive (EU) 2022/2556 (DORA amending directive) — https://eur-lex.europa.eu/eli/dir/2022/2556/oj
3. Directive (EU) 2022/2555 (NIS2), Art 4 — https://eur-lex.europa.eu/eli/dir/2022/2555/oj
4. Commission Delegated Regulation (EU) 2024/1772 — https://eur-lex.europa.eu/eli/reg_del/2024/1772/oj
5. Commission Delegated Regulation (EU) 2025/301 — https://eur-lex.europa.eu/eli/reg_del/2025/301/oj
6. Joint Committee of the ESAs, DORA pages and Q&A 🟡 — https://www.eiopa.europa.eu/digital-operational-resilience-act-dora_en
7. ESAs, *European Supervisory Authorities designate critical ICT third-party providers*, 18 Nov 2025 — https://www.esma.europa.eu/press-news/esma-news/european-supervisory-authorities-designate-critical-ict-third-party-providers

## references/third_party_register_and_contracts.md (inlined)

# DORA register of information and ICT third-party contracts

> Rules last verified 2026-11-26 (2025/532, CTPP list and pending amendments added; in-force rules unchanged since 2026-11-17) against the EUR-Lex texts cited below. Re-check before relying on a deadline or threshold.

Confidence: 🟢 legal text · 🟡 ESA guidance or Q&A · 🔴 our reading, typical evidence only

## The register (Art 28(3))

Every financial entity keeps, at entity and at consolidated level, a register
of all contractual arrangements on the use of ICT services from ICT
third-party service providers, distinguishing those that support critical or
important functions. It reports new arrangements on critical functions and
makes the full register available to the competent authority on request. 🟢
Templates: Implementing Regulation (EU) 2024/2956; providers are identified by
LEI (EUID for some). 🟢 · First collection by the ESAs ran in spring 2025. 🟡

## Before signing (Art 28(4)-(5))

Assess whether the arrangement covers a critical or important function, check
supervisory conditions, identify and assess risks incl. concentration, do due
diligence on the provider, identify conflicts of interest. Contract only with
providers meeting appropriate information-security standards. 🟢

## What every contract must contain (Art 30(2))

| | Term |
|---|---|
| (a) | clear description of all functions and services, incl. whether subcontracting of critical functions is allowed and on what conditions |
| (b) | locations of service and data processing, and notice of changes |
| (c) | availability, authenticity, integrity and confidentiality of data, incl. personal data |
| (d) | access, recovery and return of data on insolvency, resolution, discontinuation or termination |
| (e) | service level descriptions and updates |
| (f) | assistance in ICT incidents at no or ex-ante cost |
| (g) | cooperation with competent and resolution authorities |
| (h) | termination rights and minimum notice periods |
| (i) | participation in security awareness and resilience training |
🟢 Art 30(2)

## More for critical or important functions (Art 30(3))

| | Term |
|---|---|
| (a) | full service levels with precise quantitative and qualitative targets |
| (b) | notice periods and reporting obligations to the entity |
| (c) | provider business contingency plans and security measures |
| (d) | participation and cooperation in the entity's TLPT |
| (e) | unrestricted rights of access, inspection and audit |
| (f) | exit strategies, in particular a mandatory adequate transition period |
🟢 Art 30(3)

Also: a documented exit strategy for each such service, realistic, feasible and
adequately tested, with transition plans. 🟢 Art 28(8). The policy on contracts
for critical functions follows Delegated Regulation (EU) 2024/1773. 🟢

## Subcontracting critical or important functions (Art 30(2)(a), 30(5))

Delegated Regulation (EU) 2025/532 sets what you must assess and write into the
contract when an ICT provider may subcontract services that support a critical
or important function. Adopted by the Commission in March 2025 and published
in the OJ in July 2025 🟡 (Norton Rose Fulbright, A&O Shearman and Jones Day,
July 2025). Before allowing subcontracting: a risk assessment covering the
provider's own due diligence and oversight of its subcontractors, concentration
and the location of subcontractors 🟡. In the contract: which services may be
subcontracted and on what conditions, the provider's duty to monitor its
subcontractors, advance notice of material changes, and your right to object
and to terminate if a material change goes ahead or subcontracting happens
without authorisation 🟡. The Commission removed the ESAs' draft article that
would have made financial entities monitor the whole chain themselves 🟡; the
duty to know the chain stays, through the provider and the register's
subcontractor rows (2024/2956). Read the regulation itself before you redraft
a clause: this summary is from law-firm briefings. `register_of_information_check.py`
does not test these terms. 🔴

## Concentration and third countries (Art 29)

Assess whether a contract makes you dependent on a provider that is not easily
substitutable, or creates multiple arrangements with the same or closely
connected providers. With third-country providers and subcontracting chains,
weigh insolvency law, data recovery and supervisory access. 🟢 Art 29(1)-(2)

## How the checker reads "present"

A term counts as present when your CSV lists its letter. It does not read the
contract: a lawyer or contract manager confirms each letter against the clause.
That is the evidence an auditor asks for. 🔴

## Sources

1. Regulation (EU) 2022/2554, Arts 28-30 — https://eur-lex.europa.eu/eli/reg/2022/2554/oj
2. Commission Implementing Regulation (EU) 2024/2956 (register templates) — https://eur-lex.europa.eu/eli/reg_impl/2024/2956/oj
3. Commission Delegated Regulation (EU) 2024/1773 (contractual policy) — https://eur-lex.europa.eu/eli/reg_del/2024/1773/oj
4. EBA, register of information reporting pages 🟡 — https://www.eba.europa.eu/
5. EIOPA, DORA pages 🟡 — https://www.eiopa.europa.eu/digital-operational-resilience-act-dora_en
6. ESMA, DORA pages 🟡 — https://www.esma.europa.eu/
7. Commission Delegated Regulation (EU) 2025/532 (subcontracting ICT services supporting critical or important functions) — https://eur-lex.europa.eu/eli/reg_del/2025/532/oj; summaries by Norton Rose Fulbright and Jones Day (July 2025) 🟡

## assets/entities.example.csv (inlined)

```csv
name,type,microenterprise,exemption,simplified,nis2_identified,ctpp_designated
Nordbank AG,credit-institution,no,,,yes,
PayFlow GmbH,payment-institution,no,,,no,
MiniPay UG,payment-institution,yes,,psd2-exempt-pi,no,
Assekuranz Makler KG,insurance-intermediary,no,intermediary-sme,,no,
Alpine Capital Partners,aifm,no,,,no,
CoreHost Cloud SE,ict-tpp,no,,,yes,no
Velo Pension Fund,iorp,no,iorp-15-members,,no,
Mystery Fintech,neo-bank,no,,,no,
```

## assets/incidents.example.csv (inlined)

```csv
id,aware_at,classified_at,critical_services,malicious_access,clients_pct,clients,counterparts_pct,transactions_pct,transaction_value_pct,relevant_clients,reputational,duration_h,cif_downtime_h,member_states,data_impact,economic_eur,root_cause_id,initial_at,intermediate_at,intermediate_updated_at,recovered_at,final_at,clients_informed_at
ICT-301,2026-11-13T19:10:00+01:00,2026-11-13T21:00:00+01:00,yes,no,14,42000,,,,no,media,6,4.5,1,no,60000,RC-DNS,2026-11-14T00:30:00+01:00,,,2026-11-14T03:00:00+01:00,,
ICT-302,2026-11-16T08:20:00+01:00,,yes,yes,,,,,,,,1,0.5,1,yes,,RC-PHISH,,,,,,
ICT-303,2026-09-02T10:00:00+02:00,2026-09-02T11:00:00+02:00,yes,no,3,9000,,,,no,,30,3,2,no,250000,RC-STOR,2026-09-02T14:30:00+02:00,2026-09-05T12:00:00+02:00,,2026-09-03T18:00:00+02:00,2026-10-03T12:00:00+02:00,2026-09-02T16:00:00+02:00
ICT-304,2026-10-20T09:00:00+02:00,,yes,no,2,800,,,,no,,3,1,1,no,30000,RC-BATCH,,,,,,
ICT-305,2026-11-10T09:00:00+01:00,,yes,no,4,1200,,,,no,complaints,4,1.5,1,no,40000,RC-BATCH,,,,,,
ICT-306,2026-11-15T22:00:00+01:00,,no,no,,,,,,,,2,,1,no,,,,,,,,
```

## assets/major_incident_runbook.md (inlined)

# DORA major ICT incident runbook

Fill the standing part once; copy the per-incident part for each incident.
Keep it with the incident record. Deadlines: Delegated Regulation (EU) 2025/301 Art 5.

## Standing set-up

| Item | Value |
|---|---|
| Competent authority and submission channel | |
| Entity kind for Art 5(5) (credit institution / CCP / trading venue / NIS2-identified / other) | |
| Copy to NIS2 CSIRT required by our Member State? (DORA Art 19(1)) | |
| Bank holidays file for `--holidays` | |
| Who classifies (name, deputy) | |
| Who submits (name, deputy) | |
| Who informs clients (DORA Art 19(3)) | |
| Register of critical or important functions (DORA Art 3(22)) | |

## Per incident

| Step | Time (with offset) | Who | Note |
|---|---|---|---|
| Detected | | | |
| Aware | | | starts the 24 h ceiling |
| Classified major | | | starts the 4 h clock; attach the criteria met |
| Initial notification sent | | | due min(classified + 4 h, aware + 24 h) |
| Clients informed | | | if financial interests affected |
| Intermediate report sent | | | due initial + 72 h |
| Regular activities recovered | | | send an updated intermediate report |
| Final report sent | | | due last intermediate + 1 month |
| Authority told of a delay (Art 5(3)) | | | before the deadline, with reasons |

Then run:

```bash
python scripts/dora_incident_classifier.py --incidents incidents.csv --entity <kind> --holidays 2026-12-25,2026-12-26
```

## assets/register.example.csv (inlined)

```csv
contract_id,provider,provider_lei,provider_country,service,critical_or_important,function,art30_2,art30_3,exit_plan,risk_assessment,subcontractors,substitutable,last_review
C-001,Cloudhost SE,529900ABCDEFGHIJ1234,DE,IaaS core banking,yes,payments;core-ledger,a;b;c;d;e;f;g;h;i,a;b;c;e;f,documented,yes,yes,no,2026-03-01
C-002,Cloudhost SE,529900ABCDEFGHIJ1234,DE,managed backup,yes,core-ledger,a;b;c;d;e;f;g;h;i,a;b;c;d;e;f,tested,yes,yes,yes,2026-06-12
C-003,CardSwitch Inc,,US,card processing,yes,card-issuing,a;b;c;e;g;h,a;b;e,none,no,unknown,unknown,2024-02-10
C-004,OfficeSuite BV,724500ZYXWVUTSRQ9876,NL,email and office,no,,a;b;c;d;e;g;h,,none,yes,yes,yes,2026-01-15
C-005,HR Payroll GmbH,391200QWERTYUIOP5555,DE,payroll SaaS,,,a;b;c,,none,,unknown,,
```

## scripts/dora_incident_classifier.py (inlined — save as dora_incident_classifier.py to run)

```python
#!/usr/bin/env python3
"""Classify ICT-related incidents as major under DORA and run the reporting clock.

A financial entity reports every major ICT-related incident to its competent
authority (Regulation (EU) 2022/2554 Art 19). Whether an incident is major is
set by Commission Delegated Regulation (EU) 2024/1772; the deadlines by
Commission Delegated Regulation (EU) 2025/301. This script reads an incident
log, applies the classification exactly as Art 8 of 2024/1772 states it,
checks recurring incidents, and says which report is due when.

Major (2024/1772 Art 8(1)): the incident affected CRITICAL SERVICES (Art 6: ICT services supporting critical
or important functions, authorised or supervised financial services, or a successful malicious unauthorised
access) AND either
  (a) a successful, malicious, unauthorised access that may result in data losses (Art 9(5)(b)), or
  (b) two or more of the other materiality thresholds of Art 9:
      clients     > 10% of clients using the service, > 100 000 clients, > 30% of financial counterparts,
                  > 10% of daily transactions (number or value), or relevant clients affected     Art 9(1)
      reputation  media, repeated complaints, regulatory requirements missed, client loss          Art 9(2)
      duration    > 24 h, or downtime > 2 h of a service supporting a critical or important function Art 9(3)
      geography   impact in two or more Member States                                               Art 9(4)
      data        adverse impact on availability, authenticity, integrity or confidentiality       Art 9(5)(a)
      economic    costs and losses > EUR 100 000                                                    Art 9(6)
Recurring (Art 8(2)): incidents not major on their own, same apparent root cause, at least twice in six months,
  jointly meeting Art 8(1): treated as one major incident. Checked monthly; not for microenterprises or Art 16 entities.

Deadlines (2025/301 Art 5)
  initial         4 h after classification as major, and no later than 24 h after awareness; if classified
                  later than 24 h after awareness, 4 h after classification                 Art 5(1)(a), 5(2)
  intermediate    72 h after the initial notification, and again when regular activities are recovered  Art 5(1)(b)
  final           1 month after the latest intermediate report                               Art 5(1)(c)
  weekends/bank holidays: by noon of the next working day, except initial and intermediate reports of credit
  institutions, CCPs, trading venues and NIS2-identified entities                           Art 5(4)-(5)
  late: tell the authority before the deadline, with reasons                                Art 5(3)
  clients: inform affected clients without undue delay when their financial interests are hit  DORA Art 19(3)

Incident CSV columns (timestamps ISO 8601 with offset):
  id, aware_at, classified_at, critical_services (yes|no: yes if ANY Art 6 condition holds, incl. a successful
  malicious unauthorised access), malicious_access (yes|no), clients_pct, clients,
  counterparts_pct, transactions_pct, transaction_value_pct, relevant_clients (yes|no), reputational
  (semicolon list: media;complaints;regulatory;client_loss or blank), duration_h, cif_downtime_h,
  member_states (count), data_impact (yes|no), economic_eur, root_cause_id, initial_at, intermediate_at,
  intermediate_updated_at, recovered_at, final_at, clients_informed_at

Deterministic, stdlib only, no network; submits nothing.

Exit codes:
    0  nothing major, or every due report on time
    2  reports pending, or findings below BLOCKER
    3  invalid input
    4  an overdue report, or an incident still unclassified more than 24 h after awareness
"""

import argparse
import calendar
import csv
import datetime as dt
import io
import json
import sys

UTC = dt.timezone.utc
H = dt.timedelta(hours=1)
YES = {"yes", "y", "true", "1"}
NO = {"no", "n", "false", "0"}
REPUTATION = {"media": "reflected in the media", "complaints": "repeated complaints from different clients",
              "regulatory": "regulatory requirements not met", "client_loss": "likely loss of clients with material impact"}
NO_RELIEF = {"credit-institution", "ccp", "trading-venue", "nis2-identified"}
SEVERITY_ORDER = ["BLOCKER", "HIGH", "MEDIUM", "INFO"]

SAMPLE = """id,aware_at,classified_at,critical_services,malicious_access,clients_pct,clients,counterparts_pct,transactions_pct,transaction_value_pct,relevant_clients,reputational,duration_h,cif_downtime_h,member_states,data_impact,economic_eur,root_cause_id,initial_at,intermediate_at,intermediate_updated_at,recovered_at,final_at,clients_informed_at
ICT-301,2026-11-13T19:10:00+01:00,2026-11-13T21:00:00+01:00,yes,no,14,42000,,,,no,media,6,4.5,1,no,60000,RC-DNS,2026-11-14T00:30:00+01:00,,,2026-11-14T03:00:00+01:00,,
ICT-302,2026-11-16T08:20:00+01:00,,yes,yes,,,,,,,,1,0.5,1,yes,,RC-PHISH,,,,,,
ICT-303,2026-09-02T10:00:00+02:00,2026-09-02T11:00:00+02:00,yes,no,3,9000,,,,no,,30,3,2,no,250000,RC-STOR,2026-09-02T14:30:00+02:00,2026-09-05T12:00:00+02:00,,2026-09-03T18:00:00+02:00,2026-10-03T12:00:00+02:00,2026-09-02T16:00:00+02:00
ICT-304,2026-10-20T09:00:00+02:00,,yes,no,2,800,,,,no,,3,1,1,no,30000,RC-BATCH,,,,,,
ICT-305,2026-11-10T09:00:00+01:00,,yes,no,4,1200,,,,no,complaints,4,1.5,1,no,40000,RC-BATCH,,,,,,
ICT-306,2026-11-15T22:00:00+01:00,,no,no,,,,,,,,2,,1,no,,,,,,,,
"""

RULES_VERIFIED = "2026-11-17"  # bump after re-checking the cited articles


def norm(v):
    return (v or "").strip()


def b(row, col):
    v = norm(row.get(col)).lower()
    if not v:
        return None
    if v in YES:
        return True
    if v in NO:
        return False
    raise ValueError(f"{col}: '{row.get(col)}' is not yes/no (leave it blank if not assessed)")


def f(row, col, line):
    v = norm(row.get(col))
    if not v:
        return None
    try:
        return float(v)
    except ValueError:
        raise ValueError(f"row {line} {col}: '{v}' is not a number")


def ts(row, col, line):
    v = norm(row.get(col))
    if not v:
        return None
    try:
        t = dt.datetime.fromisoformat(v.replace("Z", "+00:00"))
    except ValueError:
        raise ValueError(f"row {line} {col}: '{v}' is not ISO 8601")
    if t.tzinfo is None:
        raise ValueError(f"row {line} {col}: '{v}' needs a UTC offset")
    return t


def add_month(t):
    y, m = (t.year + 1, 1) if t.month == 12 else (t.year, t.month + 1)
    return t.replace(year=y, month=m, day=min(t.day, calendar.monthrange(y, m)[1]))


def fmt(t):
    return t.astimezone(UTC).strftime("%Y-%m-%d %H:%M UTC") if t else "-"


def thresholds(m):
    """m: dict of measures. Returns (met list, unknown count)."""
    met, unknown = [], 0
    c = []
    for key, lim, label in (("clients_pct", 10, "> 10% of clients"), ("clients", 100000, "> 100 000 clients"),
                            ("counterparts_pct", 30, "> 30% of counterparts"), ("transactions_pct", 10, "> 10% of daily transactions"),
                            ("transaction_value_pct", 10, "> 10% of daily transaction value")):
        if m.get(key) is not None and m[key] > lim:
            c.append(label)
    if m.get("relevant_clients"):
        c.append("relevant clients or counterparts affected")
    if c:
        met.append(("clients", "Art 9(1)", ", ".join(c)))
    elif m.get("clients_pct") is None and m.get("clients") is None:
        unknown += 1
    if m.get("reputational"):
        met.append(("reputation", "Art 9(2)", ", ".join(REPUTATION[r] for r in m["reputational"])))
    d = []
    if m.get("duration_h") is not None and m["duration_h"] > 24:
        d.append(f"duration {m['duration_h']:g} h > 24 h")
    if m.get("cif_downtime_h") is not None and m["cif_downtime_h"] > 2:
        d.append(f"downtime {m['cif_downtime_h']:g} h > 2 h on a critical or important function")
    if d:
        met.append(("duration", "Art 9(3)", ", ".join(d)))
    elif m.get("duration_h") is None:
        unknown += 1
    if m.get("member_states") is not None and m["member_states"] >= 2:
        met.append(("geography", "Art 9(4)", f"{m['member_states']:g} Member States"))
    if m.get("data_impact"):
        met.append(("data", "Art 9(5)(a)", "adverse impact on data"))
    elif m.get("data_impact") is None:
        unknown += 1
    if m.get("economic_eur") is not None and m["economic_eur"] > 100000:
        met.append(("economic", "Art 9(6)", f"EUR {m['economic_eur']:,.0f} > EUR 100 000"))
    elif m.get("economic_eur") is None:
        unknown += 1
    return met, unknown


def measures(row, line):
    rep = [r.strip().lower() for r in norm(row.get("reputational")).replace(",", ";").split(";") if r.strip()]
    bad = [r for r in rep if r not in REPUTATION]
    if bad:
        raise ValueError(f"row {line} reputational: unknown '{', '.join(bad)}' (media, complaints, regulatory, client_loss)")
    return {"critical_services": b(row, "critical_services"), "malicious_access": b(row, "malicious_access"),
            "clients_pct": f(row, "clients_pct", line), "clients": f(row, "clients", line),
            "counterparts_pct": f(row, "counterparts_pct", line), "transactions_pct": f(row, "transactions_pct", line),
            "transaction_value_pct": f(row, "transaction_value_pct", line), "relevant_clients": b(row, "relevant_clients"),
            "reputational": rep, "duration_h": f(row, "duration_h", line), "cif_downtime_h": f(row, "cif_downtime_h", line),
            "member_states": f(row, "member_states", line), "data_impact": b(row, "data_impact"),
            "economic_eur": f(row, "economic_eur", line)}


def classify(m):
    if m["critical_services"] is None:
        return None, ["critical_services not assessed (Art 6)"], []
    if not m["critical_services"]:
        return False, ["critical services not affected: never major (Art 8(1))"], []
    if m["malicious_access"]:
        return True, ["critical services + successful malicious unauthorised access that may cause data loss (Art 8(1)(a), Art 9(5)(b))"], []
    met, unknown = thresholds(m)
    if len(met) >= 2:
        return True, ["critical services + " + "; ".join(f"{k} ({ref}: {d})" for k, ref, d in met)], met
    if m["malicious_access"] is None:
        return None, ["critical services affected but malicious_access not assessed; a successful malicious access alone makes it major (Art 8(1)(a))"], met
    if len(met) + unknown >= 2:
        return None, [f"critical services + {len(met)} threshold(s) met, {unknown} not assessed; two decide it"], met
    return False, [f"critical services but only {len(met)} other threshold met" + (f": {met[0][0]}" if met else "")], met


def next_working(t, holidays):
    """Noon of the next working day (local offset of t) if t falls on a weekend or holiday."""
    if t.weekday() < 5 and t.date() not in holidays:
        return t, False
    d = t
    while True:
        d = (d + dt.timedelta(days=1)).replace(hour=12, minute=0, second=0, microsecond=0)
        if d.weekday() < 5 and d.date() not in holidays:
            return d, True


def run(text, now, entity, micro, holidays, warn):
    rows = list(csv.DictReader(io.StringIO(text)))
    if not rows:
        raise ValueError("incident log has no rows")
    incs = []
    for i, r in enumerate(rows):
        line = i + 2
        iid = norm(r.get("id")) or f"row {line}"
        t = {c: ts(r, c, line) for c in ("aware_at", "classified_at", "initial_at", "intermediate_at",
                                          "intermediate_updated_at", "recovered_at", "final_at", "clients_informed_at")}
        if t["aware_at"] is None:
            raise ValueError(f"row {line} ({iid}): aware_at is required")
        for c, v in t.items():
            if v and v < t["aware_at"]:
                raise ValueError(f"row {line} ({iid}): {c} is before aware_at")
        for a_, b_ in (("initial_at", "intermediate_at"), ("intermediate_at", "final_at")):
            if t[a_] and t[b_] and t[b_] < t[a_]:
                raise ValueError(f"row {line} ({iid}): {b_} is before {a_}")
        m = measures(r, line)
        major, why, met = classify(m)
        incs.append({"id": iid, "row": r, "t": t, "m": m, "major": major, "why": why, "met": met,
                     "root": norm(r.get("root_cause_id")), "recurring": False, "reports": [], "findings": []})

    if not micro and entity != "art16":
        groups = {}
        for x in incs:
            if x["major"] is not True and x["root"] and x["m"]["critical_services"]:
                groups.setdefault(x["root"], []).append(x)
        for root, xs in groups.items():
            xs.sort(key=lambda x: x["t"]["aware_at"])
            # Sliding window: the first incident that completes a qualifying set within 183 days
            # (Art 8(2) "at least twice within 6 months") becomes the reportable major incident.
            for anchor in xs[1:]:
                window = [x for x in xs if dt.timedelta(0) <= anchor["t"]["aware_at"] - x["t"]["aware_at"] <= dt.timedelta(days=183)]
                if len(window) < 2:
                    continue
                agg = {"critical_services": True, "malicious_access": any(x["m"]["malicious_access"] for x in window)}
                for k in ("clients", "economic_eur", "duration_h", "cif_downtime_h"):
                    vals = [x["m"][k] for x in window if x["m"][k] is not None]
                    agg[k] = sum(vals) if vals else None
                for k in ("clients_pct", "counterparts_pct", "transactions_pct", "transaction_value_pct", "member_states"):
                    vals = [x["m"][k] for x in window if x["m"][k] is not None]
                    agg[k] = max(vals) if vals else None
                agg["relevant_clients"] = any(x["m"]["relevant_clients"] for x in window)
                agg["reputational"] = sorted({r for x in window for r in x["m"]["reputational"]})
                agg["data_impact"] = any(x["m"]["data_impact"] for x in window)
                maj, why, _ = classify(agg)
                if maj:
                    last = anchor
                    last["major"], last["recurring"] = True, True
                    last["why"] = [f"RECURRING: {len(window)} incidents with root cause {root} within 6 months jointly meet Art 8(1): {why[0]} (Art 8(2)). Aggregation here sums clients, costs and durations and takes the widest share; confirm the method with your competent authority"]
                    break

    counts = {s: 0 for s in SEVERITY_ORDER}
    pending = 0
    relief_allowed = entity not in NO_RELIEF
    for x in incs:
        t, fs = x["t"], x["findings"]

        def add(sev, code, msg, ref):
            fs.append({"severity": sev, "code": code, "message": msg, "ref": ref})

        if x["major"] is None:
            sev = "BLOCKER" if now - t["aware_at"] > 24 * H else "HIGH"
            add(sev, "UNCLASSIFIED", f"{x['why'][0]}. Classify now: the initial notification is due no later than 24 h after awareness if it is major", "RTS 2024/1772 Arts 6-9; RTS 2025/301 Art 5(1)(a)")
        if x["major"] is not True:
            if x["major"] is False:
                add("INFO", "NOT_MAJOR", x["why"][0] + ". Keep the classification record; voluntary notification of significant cyber threats is possible (DORA Art 19(2))", "RTS 2024/1772 Art 8")
            x.pop("row")
            continue
        cls = t["classified_at"]
        if cls is None and x["recurring"]:
            add("HIGH", "RECURRING_MAJOR", "recurring incidents jointly meet the major criteria: classify now and record it; the initial notification is due 4 h after that classification", "RTS 2024/1772 Art 8(2); RTS 2025/301 Art 5(1)(a)")
            x["reports"].append({"report": "initial", "due": None, "sent": None, "status": "WAITING",
                                 "waiting_for": "classification (then 4 h)", "ref": "RTS 2025/301 Art 5(1)(a)"})
            x.pop("row")
            continue
        if cls is None:
            add("HIGH", "CLASSIFICATION_TIME_MISSING", "major on the data given but no classified_at; the initial clock is taken as 24 h after awareness. Record when you classified it", "RTS 2025/301 Art 5(1)(a)")
            due_init = t["aware_at"] + 24 * H
        elif cls - t["aware_at"] > 24 * H:
            due_init = cls + 4 * H
            add("MEDIUM", "LATE_CLASSIFICATION", "classified more than 24 h after awareness: initial is due 4 h after classification; keep the reasons", "RTS 2025/301 Art 5(2)")
        else:
            due_init = min(cls + 4 * H, t["aware_at"] + 24 * H)
        plan = [("initial", due_init, "RTS 2025/301 Art 5(1)(a)")]
        plan.append(("intermediate", t["initial_at"] + 72 * H if t["initial_at"] else None, "RTS 2025/301 Art 5(1)(b)"))
        last_inter = t["intermediate_updated_at"] or t["intermediate_at"]
        plan.append(("final", add_month(last_inter) if last_inter else None, "RTS 2025/301 Art 5(1)(c)"))
        for name, due, ref in plan:
            sent = t[f"{name}_at"]
            eff, moved = (due, False)
            if due and (relief_allowed or name == "final"):
                eff, moved = next_working(due, holidays)
            rep = {"report": name, "due": eff.isoformat() if eff else None, "sent": sent.isoformat() if sent else None, "ref": ref}
            if moved:
                rep["note"] = "deadline fell on a weekend or bank holiday: noon of the next working day (Art 5(4))"
            if sent and eff and sent > eff:
                rep["status"] = "LATE"
                add("HIGH", "LATE", f"{name} sent {round((sent - eff) / H, 1)} h after the deadline; Art 5(3) required telling the authority before it passed", ref)
            elif sent:
                rep["status"] = "ON_TIME"
            elif eff is None:
                rep["status"] = "WAITING"
                rep["waiting_for"] = "initial notification" if name == "intermediate" else "intermediate report"
            elif now > eff:
                rep["status"] = "OVERDUE"
                add("BLOCKER", "OVERDUE", f"{name} was due {fmt(eff)}, {round((now - eff) / H, 1)} h ago", ref)
            else:
                rep["status"] = "DUE"
                rep["hours_left"] = round((eff - now) / H, 1)
                if eff - now <= warn:
                    add("MEDIUM", "DUE_SOON", f"{name} due {fmt(eff)} ({rep['hours_left']} h left); if you cannot make it, tell the authority before it passes (Art 5(3))", ref)
            x["reports"].append(rep)
        if t["recovered_at"] and t["intermediate_at"] and not t["intermediate_updated_at"] and t["recovered_at"] > t["intermediate_at"]:
            add("MEDIUM", "UPDATE_ON_RECOVERY", "regular activities recovered after the intermediate report: send an updated intermediate report", "RTS 2025/301 Art 5(1)(b)")
        if (x["met"] and any(k == "clients" for k, _, _ in x["met"])) and not t["clients_informed_at"]:
            add("HIGH", "CLIENTS_NOT_INFORMED", "clients affected: if their financial interests are hit, inform them without undue delay of the incident and the mitigation", "DORA Art 19(3)")
        x.pop("row")

    for x in incs:
        for fnd in x["findings"]:
            counts[fnd["severity"]] += 1
        pending += sum(1 for r in x["reports"] if r["status"] in {"DUE", "WAITING"})
        x["aware_at"] = x["t"]["aware_at"].isoformat()
        del x["t"], x["m"]
        x["met"] = [{"criterion": k, "ref": ref, "detail": d} for k, ref, d in x["met"]]
    verdict = "OVERDUE" if counts["BLOCKER"] else "OPEN" if pending or counts["HIGH"] or counts["MEDIUM"] else "ON_TIME"
    notes = []
    if not holidays:
        notes.append("no --holidays given: bank holidays are treated as working days, so the Art 5(4) relief may be missed on them")
    return {"verdict": verdict, "as_of": now.isoformat(), "entity": entity, "weekend_relief": relief_allowed, "notes": notes,
            "summary": {"incidents": len(incs), "major": sum(1 for x in incs if x["major"]),
                        "unclassified": sum(1 for x in incs if x["major"] is None), "pending_reports": pending, "findings": counts},
            "incidents": incs}


def render(out):
    lines = [f"DORA major-incident clock: {out['verdict']}  (as of {fmt(dt.datetime.fromisoformat(out['as_of']))}; entity {out['entity']})", ""]
    for x in out["incidents"]:
        s = {True: "MAJOR", False: "not major", None: "UNCLASSIFIED"}[x["major"]]
        lines.append(f"- {x['id']}: {s}  ({x['why'][0]})")
        for r in x["reports"]:
            due = fmt(dt.datetime.fromisoformat(r["due"])) if r["due"] else f"after {r.get('waiting_for', '?')}"
            extra = f", {r['hours_left']} h left" if "hours_left" in r else ""
            note = f"  ({r['note']})" if r.get("note") else ""
            lines.append(f"    {r['report']:<13} {r['status']:<8} due {due}{extra}  [{r['ref']}]{note}")
        for f_ in sorted(x["findings"], key=lambda f_: SEVERITY_ORDER.index(f_["severity"])):
            lines.append(f"    {f_['severity']:<7} {f_['code']}: {f_['message']} [{f_['ref']}]")
    s = out["summary"]
    lines += ["", f"{s['incidents']} incidents, {s['major']} major, {s['unclassified']} unclassified, {s['pending_reports']} reports pending. "
              "Findings: " + ", ".join(f"{k} {v}" for k, v in s["findings"].items()),
              *[f"Note: {n}" for n in out["notes"]],
              "Report to the financial competent authority with the ITS templates (Implementing Regulation (EU) 2025/302)."]
    lines += ["", f"Rules last verified {RULES_VERIFIED}. Not legal advice: confirm with counsel or the competent authority."]
    return "\n".join(lines)


EXIT = {"ON_TIME": 0, "OPEN": 2, "OVERDUE": 4}


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__.split("\n\n")[0],
                                epilog="Exit codes: 0 on time, 2 open (includes a report sent late, and reports not yet due, e.g. an intermediate report still waiting on the initial one), 3 invalid input (also a report timestamp before aware_at), 4 overdue or unclassified after 24 h. "
                                       "Weekdays and noon are evaluated in each timestamp's own UTC offset: write timestamps in the Member State's local time.")
    p.add_argument("--incidents", help="incident log CSV (columns in the module docstring)")
    p.add_argument("--entity", default="other", choices=["credit-institution", "ccp", "trading-venue", "nis2-identified", "art16", "other"],
                   help="entity kind: decides weekend relief (Art 5(5)) and the recurring check (art16 = simplified framework)")
    p.add_argument("--microenterprise", action="store_true", help="skip the recurring-incident check (RTS 2024/1772 Art 8(2))")
    p.add_argument("--holidays", default="", help="comma-separated bank holidays YYYY-MM-DD in your Member State")
    p.add_argument("--as-of", help="evaluation time, ISO 8601 with offset (default: now)")
    p.add_argument("--warn-hours", type=float, default=4, help="flag reports due within this many hours (default 4)")
    p.add_argument("--sample", action="store_true", help="run on a built-in example log")
    p.add_argument("--output", choices=["text", "json"], default="text")
    p.add_argument("--json", action="store_true", help="shorthand for --output json")
    a = p.parse_args(argv)
    if a.json:
        a.output = "json"
    try:
        holidays = set()
        for d in [x.strip() for x in a.holidays.split(",") if x.strip()]:
            try:
                holidays.add(dt.date.fromisoformat(d))
            except ValueError:
                raise ValueError(f"--holidays: '{d}' is not YYYY-MM-DD")
        if a.sample:
            text, now = SAMPLE, dt.datetime(2026, 11, 17, 8, 0, tzinfo=UTC)
        else:
            if not a.incidents:
                p.print_usage(sys.stderr)
                print("error: give --incidents or --sample", file=sys.stderr)
                return 3
            with open(a.incidents, newline="", encoding="utf-8-sig") as fh:
                text = fh.read()
            now = ts({"x": a.as_of}, "x", 0) if a.as_of else dt.datetime.now(UTC)
        if a.warn_hours < 0:
            raise ValueError("--warn-hours must not be negative")
        out = run(text, now, a.entity, a.microenterprise, holidays, a.warn_hours * H)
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

## scripts/dora_scope_check.py (inlined — save as dora_scope_check.py to run)

```python
#!/usr/bin/env python3
"""Check which entities DORA (Regulation (EU) 2022/2554) catches and which regime applies to each.

DORA has applied since 17 January 2025 (Art 64) to the twenty financial entity
types of Art 2(1)(a)-(t) and reaches ICT third-party service providers (u)
through contracts and, if designated critical, direct oversight. Art 2(3)
excludes six groups; Art 16 puts five small or exempted types on a simplified
ICT risk-management framework; microenterprises get specific relief in several
articles. This script reads an entity list and returns, per entity, in or out,
the regime, the pillars that apply, and the first actions.

Entity CSV columns
  name, type (key; --list-types), microenterprise (yes|no), exemption (blank or one key of --list-exemptions),
  simplified (blank or one key of --list-simplified), nis2_identified (yes|no), ctpp_designated (yes|no, for ict-tpp)

Regimes
  FULL          Arts 5-15 ICT risk management, Arts 17-23 incidents, Arts 24-27 testing, Arts 28-30 third-party risk
  SIMPLIFIED    Art 16 replaces Arts 5-15; the other pillars still apply (proportionately, Art 4)
  EXCLUDED      Art 2(3)
  TPP           ICT third-party service provider: Art 30 terms flow down by contract; Arts 31-44 oversight only if
                designated critical (CTPP)

Deterministic, stdlib only, no network. Not legal advice: the competent authority decides borderline status.

Exit codes:
    0  every entity placed
    2  placed with findings to act on
    3  invalid input
    4  an entity cannot be placed (unknown type)
"""

import argparse
import csv
import io
import json
import sys

TYPES = {
    "credit-institution": ("credit institution", "(a)"), "payment-institution": ("payment institution, incl. PSD2-exempted", "(b)"),
    "aisp": ("account information service provider", "(c)"), "e-money-institution": ("electronic money institution, incl. exempted", "(d)"),
    "investment-firm": ("investment firm", "(e)"), "casp": ("crypto-asset service provider (MiCA) or issuer of asset-referenced tokens", "(f)"),
    "csd": ("central securities depository", "(g)"), "ccp": ("central counterparty", "(h)"), "trading-venue": ("trading venue", "(i)"),
    "trade-repository": ("trade repository", "(j)"), "aifm": ("manager of alternative investment funds", "(k)"),
    "ucits-manco": ("UCITS management company", "(l)"), "drsp": ("data reporting service provider", "(m)"),
    "insurer": ("insurance or reinsurance undertaking", "(n)"), "insurance-intermediary": ("insurance, reinsurance or ancillary insurance intermediary", "(o)"),
    "iorp": ("institution for occupational retirement provision", "(p)"), "cra-agency": ("credit rating agency", "(q)"),
    "benchmark-administrator": ("administrator of critical benchmarks", "(r)"), "crowdfunding": ("crowdfunding service provider", "(s)"),
    "securitisation-repository": ("securitisation repository", "(t)"), "ict-tpp": ("ICT third-party service provider", "(u)"),
}
EXEMPTIONS = {
    "aifm-art3-2": ("AIFM under the Art 3(2) AIFMD small-manager regime", "Art 2(3)(a)", {"aifm"}),
    "solvency-art4": ("insurance undertaking excluded by Art 4 Solvency II (small)", "Art 2(3)(b)", {"insurer"}),
    "iorp-15-members": ("IORP whose schemes have no more than 15 members in total", "Art 2(3)(c)", {"iorp"}),
    "mifid-exempt": ("person exempted under MiFID II Arts 2 and 3", "Art 2(3)(d)", {"investment-firm"}),
    "intermediary-sme": ("insurance intermediary that is a micro, small or medium-sized enterprise", "Art 2(3)(e)", {"insurance-intermediary"}),
    "post-office-giro": ("post office giro institution (CRD Art 2(5)(3))", "Art 2(3)(f)", {"credit-institution"}),
}
SIMPLIFIED = {
    "small-noninterconnected-if": ("small and non-interconnected investment firm", {"investment-firm"}),
    "psd2-exempt-pi": ("payment institution exempted under PSD2", {"payment-institution"}),
    "crd-exempt-ci": ("credit institution exempted under CRD, where the Member State did not use Art 2(4)", {"credit-institution"}),
    "emd-exempt-emi": ("electronic money institution exempted under EMD2", {"e-money-institution"}),
    "small-iorp": ("small institution for occupational retirement provision", {"iorp"}),
}
YES = {"yes", "y", "true", "1"}
SEVERITY_ORDER = ["BLOCKER", "HIGH", "MEDIUM", "INFO"]

SAMPLE = """name,type,microenterprise,exemption,simplified,nis2_identified,ctpp_designated
Nordbank AG,credit-institution,no,,,yes,
PayFlow GmbH,payment-institution,no,,,no,
MiniPay UG,payment-institution,yes,,psd2-exempt-pi,no,
Assekuranz Makler KG,insurance-intermediary,no,intermediary-sme,,no,
Alpine Capital Partners,aifm,no,,,no,
CoreHost Cloud SE,ict-tpp,no,,,yes,no
Velo Pension Fund,iorp,no,iorp-15-members,,no,
Mystery Fintech,neo-bank,no,,,no,
"""


def norm(v):
    return (v or "").strip()


def place(row, line):
    name = norm(row.get("name")) or f"row {line}"
    t = norm(row.get("type")).lower()
    ex = norm(row.get("exemption")).lower()
    simp = norm(row.get("simplified")).lower()
    micro = norm(row.get("microenterprise")).lower() in YES
    findings = []

    def add(sev, code, msg, ref):
        findings.append({"severity": sev, "code": code, "message": msg, "ref": ref})

    e = {"name": name, "type": t, "regime": None, "basis": None, "pillars": [], "findings": findings}
    if t not in TYPES:
        add("BLOCKER", "UNKNOWN_TYPE", f"type '{t}' is not an Art 2(1) entity key (--list-types). If you hold an authorisation, map it to the type it grants; a licence you do not have does not bring you in", "Art 2(1)")
        e["regime"] = "UNPLACED"
        return e
    label, letter = TYPES[t]
    e["basis"] = f"Art 2(1){letter}: {label}"
    if ex:
        if ex not in EXEMPTIONS:
            raise ValueError(f"row {line}: unknown exemption '{ex}' (--list-exemptions)")
        d, ref, types = EXEMPTIONS[ex]
        if t not in types:
            raise ValueError(f"row {line}: exemption '{ex}' does not fit type '{t}'")
        e["regime"], e["basis"] = "EXCLUDED", f"{ref}: {d}"
        add("INFO", "EXCLUDED", "outside DORA; keep the evidence for the exclusion (size, member count, authorisation) and re-check yearly", ref)
        return e
    if t == "ict-tpp":
        ctpp = norm(row.get("ctpp_designated")).lower() in YES
        e["regime"] = "TPP"
        e["pillars"] = ["Art 30 contract terms required by financial-entity customers", "support for customers' incident reporting and testing (TLPT pooled or joint where agreed)"]
        if ctpp:
            e["pillars"].append("direct oversight by the Lead Overseer, Arts 31-44; if established in a third country, financial entities may only use you once you have an EU subsidiary, set up within 12 months of designation (Art 31(12))")
            add("HIGH", "CTPP", "designated critical: oversight plan, information requests, inspections, periodic penalty payments up to 1% of average daily worldwide turnover for up to six months", "Arts 33-35, Art 35(7)-(8)")
        else:
            add("MEDIUM", "CONTRACT_FLOWDOWN", "not directly supervised, but customers must put Art 30(2) terms in every contract and Art 30(3) terms where you support a critical or important function; run register_of_information_check.py on your customer contracts", "Art 28, Art 30")
        return e
    if simp:
        if simp not in SIMPLIFIED:
            raise ValueError(f"row {line}: unknown simplified key '{simp}' (--list-simplified)")
        d, types = SIMPLIFIED[simp]
        if t not in types:
            raise ValueError(f"row {line}: simplified key '{simp}' does not fit type '{t}'")
        e["regime"] = "SIMPLIFIED"
        e["basis"] += f"; Art 16(1): {d}"
        e["pillars"] = ["simplified ICT risk-management framework (Art 16; RTS Delegated Regulation (EU) 2024/1774 Title III)",
                        "major ICT incident classification and reporting (Arts 17-19)", "digital operational resilience testing, proportionate (Arts 4, 24-25)",
                        "ICT third-party risk and register of information (Arts 28-30)"]
    else:
        e["regime"] = "FULL"
        e["pillars"] = ["ICT risk-management framework, management body accountability (Arts 5-15; RTS 2024/1774)",
                        "major ICT incident classification and reporting (Arts 17-19; RTS 2024/1772, 2025/301)",
                        "digital operational resilience testing (Arts 24-25); TLPT every 3 years if identified by the authority (Art 26)",
                        "ICT third-party risk, register of information, Art 30 contract terms, exit strategies (Arts 28-30)"]
    add("HIGH", "REGISTER_OF_INFORMATION", "maintain the register of all ICT third-party contractual arrangements and report it to the competent authority on request and as it asks (annual collection)", "Art 28(3); ITS (EU) 2024/2956")
    add("INFO", "MANAGEMENT_ACCOUNTABLE", "management body defines, approves, oversees and is responsible for the ICT risk-management framework and must keep its ICT knowledge current", "Art 5(2), 5(4)")
    if micro:
        add("INFO", "MICROENTERPRISE", "microenterprise: proportionality applies (Art 4) and several provisions are lighter; e.g. no monthly recurring-incident check (RTS 2024/1772 Art 8(2)). Check each article that names microenterprises", "Art 4; RTS 2024/1772 Art 8(2)")
    if norm(row.get("nis2_identified")).lower() in YES:
        add("MEDIUM", "NIS2_OVERLAP", "also a NIS2 entity: DORA replaces NIS2 Arts 21 and 23 for you; no weekend/holiday extension for initial and intermediate reports; the Member State may require copies to the NIS2 CSIRT", "NIS2 Art 4; DORA Art 19(1); RTS 2025/301 Art 5(5)")
    if t in {"credit-institution", "ccp", "trading-venue"}:
        add("INFO", "NO_WEEKEND_RELIEF", "initial and intermediate reports cannot slip to the next working day", "RTS 2025/301 Art 5(5)")
    return e


def run(text):
    rows = list(csv.DictReader(io.StringIO(text)))
    if not rows:
        raise ValueError("entity list has no rows")
    if not {"name", "type"} <= set(rows[0].keys()):
        raise ValueError("entity list needs columns name,type")
    ents = [place(r, i + 2) for i, r in enumerate(rows)]
    counts = {s: 0 for s in SEVERITY_ORDER}
    regimes = {}
    for e in ents:
        regimes[e["regime"]] = regimes.get(e["regime"], 0) + 1
        for f in e["findings"]:
            counts[f["severity"]] += 1
    verdict = "BLOCKED" if counts["BLOCKER"] else "FINDINGS" if counts["HIGH"] or counts["MEDIUM"] else "CLEAR"
    return {"verdict": verdict, "summary": {"entities": len(ents), "regimes": regimes, "findings": counts}, "entities": ents}


def render(out):
    lines = [f"DORA scope: {out['verdict']}", ""]
    for e in out["entities"]:
        lines.append(f"- {e['name']}: {e['regime']}" + (f"  [{e['basis']}]" if e["basis"] else ""))
        for p in e["pillars"]:
            lines.append(f"    * {p}")
        for f in sorted(e["findings"], key=lambda f: SEVERITY_ORDER.index(f["severity"])):
            lines.append(f"    {f['severity']:<7} {f['code']}: {f['message']} [{f['ref']}]")
    s = out["summary"]
    lines += ["", f"{s['entities']} entities: " + ", ".join(f"{k} {v}" for k, v in s["regimes"].items()),
              "Findings: " + ", ".join(f"{k} {v}" for k, v in s["findings"].items()),
              "Next: dora_incident_classifier.py for live incidents; register_of_information_check.py for ICT contracts."]
    return "\n".join(lines)


EXIT = {"CLEAR": 0, "FINDINGS": 2, "BLOCKED": 4}


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__.split("\n\n")[0],
                                epilog="Exit codes: 0 clear, 2 findings, 3 invalid input, 4 unplaced entity.")
    p.add_argument("--entities", help="entity CSV (columns in the module docstring)")
    p.add_argument("--list-types", action="store_true")
    p.add_argument("--list-exemptions", action="store_true")
    p.add_argument("--list-simplified", action="store_true")
    p.add_argument("--sample", action="store_true", help="run on a built-in example list")
    p.add_argument("--output", choices=["text", "json"], default="text")
    p.add_argument("--json", action="store_true", help="shorthand for --output json")
    a = p.parse_args(argv)
    if a.json:
        a.output = "json"
    if a.list_types:
        for k, (d, l) in TYPES.items():
            print(f"  {k:<26} Art 2(1){l} {d}")
        return 0
    if a.list_exemptions:
        for k, (d, ref, _) in EXEMPTIONS.items():
            print(f"  {k:<20} {d} [{ref}]")
        return 0
    if a.list_simplified:
        for k, (d, _) in SIMPLIFIED.items():
            print(f"  {k:<28} {d} [Art 16(1)]")
        return 0
    try:
        if a.sample:
            text = SAMPLE
        else:
            if not a.entities:
                p.print_usage(sys.stderr)
                print("error: give --entities or --sample", file=sys.stderr)
                return 3
            with open(a.entities, newline="", encoding="utf-8-sig") as fh:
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

## scripts/register_of_information_check.py (inlined — save as register_of_information_check.py to run)

```python
#!/usr/bin/env python3
"""Check a DORA register of information and its ICT contracts for missing terms.

Every financial entity keeps a register of all contractual arrangements on the
use of ICT services provided by ICT third-party service providers (Regulation
(EU) 2022/2554 Art 28(3)), in the templates of Implementing Regulation (EU)
2024/2956, and reports it to its competent authority on request. Art 30 lists
what every contract must contain, and more for contracts supporting critical
or important functions. This script reads the register as a CSV, one row per
contract, and finds the gaps a supervisor will find first.

Checks
  identity       provider legal entity identifier (LEI) or EUID present        ITS 2024/2956
  function       critical_or_important assessed (yes|no)                      Art 28(3), Art 3(22)
  all contracts  Art 30(2) terms (a)-(i) present                              Art 30(2)
  CIF contracts  Art 30(3) terms (a)-(f) present                              Art 30(3)
                 tested exit plan                                             Art 28(8)
                 pre-contract risk assessment and due diligence               Art 28(4)
                 subcontracting chain known                                   Art 30(2)(a), Art 29(2)
  concentration  one provider supporting several CIFs, or a CIF with no substitute   Art 29(1)
  third country  provider outside the EU supporting a CIF                     Art 29(2)

Register CSV columns:
  contract_id, provider, provider_lei, provider_country, service, critical_or_important (yes|no),
  function, art30_2 (semicolon list of present terms a..i), art30_3 (list of a..f),
  exit_plan (tested|documented|none), risk_assessment (yes|no), subcontractors (yes|no|unknown),
  substitutable (yes|no|unknown), last_review (YYYY-MM-DD)

Deterministic, stdlib only, no network; submits nothing.

Exit codes:
    0  clean
    2  findings below BLOCKER
    3  invalid input
    4  a BLOCKER: a CIF contract missing Art 30(3) terms or an exit plan, or an unassessed contract
"""

import argparse
import csv
import datetime as dt
import io
import json
import sys

ART30_2 = {
    "a": "clear description of all functions and ICT services, incl. whether subcontracting is permitted and on what conditions",
    "b": "locations (regions or countries) of service and data processing, and notice before they change",
    "c": "data protection: availability, authenticity, integrity, confidentiality, incl. personal data",
    "d": "access, recovery and return of data in an easily accessible format on insolvency, resolution, discontinuation or termination",
    "e": "service level descriptions, incl. updates and revisions",
    "f": "provider assistance in an ICT incident related to the service, at no extra cost or a cost set ex ante",
    "g": "provider cooperation with competent and resolution authorities",
    "h": "termination rights and minimum notice periods, per competent-authority expectations",
    "i": "provider participation in the entity's ICT security awareness and resilience training",
}
ART30_3 = {
    "a": "full service level descriptions with precise quantitative and qualitative performance targets",
    "b": "notice periods and reporting obligations to the entity, incl. developments that may affect service",
    "c": "provider implements and tests business contingency plans and has appropriate ICT security measures",
    "d": "provider participates and cooperates fully in the entity's TLPT (Arts 26-27)",
    "e": "unrestricted rights of access, inspection and audit by the entity, its auditor and the competent authority",
    "f": "exit strategies, in particular a mandatory adequate transition period",
}
EEA = set("AT BE BG HR CY CZ DK EE FI FR DE GR EL HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE IS LI NO".split())
SEVERITY_ORDER = ["BLOCKER", "HIGH", "MEDIUM", "INFO"]

SAMPLE = """contract_id,provider,provider_lei,provider_country,service,critical_or_important,function,art30_2,art30_3,exit_plan,risk_assessment,subcontractors,substitutable,last_review
C-001,Cloudhost SE,529900ABCDEFGHIJ1234,DE,IaaS core banking,yes,payments;core-ledger,a;b;c;d;e;f;g;h;i,a;b;c;e;f,documented,yes,yes,no,2026-03-01
C-002,Cloudhost SE,529900ABCDEFGHIJ1234,DE,managed backup,yes,core-ledger,a;b;c;d;e;f;g;h;i,a;b;c;d;e;f,tested,yes,yes,yes,2026-06-12
C-003,CardSwitch Inc,,US,card processing,yes,card-issuing,a;b;c;e;g;h,a;b;e,none,no,unknown,unknown,2024-02-10
C-004,OfficeSuite BV,724500ZYXWVUTSRQ9876,NL,email and office,no,,a;b;c;d;e;g;h,,none,yes,yes,yes,2026-01-15
C-005,HR Payroll GmbH,391200QWERTYUIOP5555,DE,payroll SaaS,,,a;b;c,,none,,unknown,,
"""

RULES_VERIFIED = "2026-11-17"  # bump after re-checking the cited articles


def norm(v):
    return (v or "").strip()


def flags(row, col):
    return {x.strip().lower() for x in norm(row.get(col)).replace(",", ";").split(";") if x.strip()}


def yn(row, col, line, allow_unknown=False):
    v = norm(row.get(col)).lower()
    ok = {"yes", "no"} | ({"unknown"} if allow_unknown else set())
    if v and v not in ok:
        raise ValueError(f"row {line} {col}: '{v}' must be one of {', '.join(sorted(ok))}")
    return v or None


def run(text, today, review_months):
    rows = list(csv.DictReader(io.StringIO(text)))
    if not rows:
        raise ValueError("register has no rows")
    missing_cols = {"contract_id", "provider", "critical_or_important", "art30_2"} - set(rows[0].keys())
    if missing_cols:
        raise ValueError("register is missing columns: " + ", ".join(sorted(missing_cols)))
    out, cif_by_provider, nonsub = [], {}, []
    for i, r in enumerate(rows):
        line = i + 2
        cid = norm(r.get("contract_id")) or f"row {line}"
        fs = []

        def add(sev, code, msg, ref):
            fs.append({"severity": sev, "code": code, "message": msg, "ref": ref})

        t2, t3 = flags(r, "art30_2"), flags(r, "art30_3")
        bad = (t2 - set(ART30_2)) | (t3 - set(ART30_3))
        if bad:
            raise ValueError(f"row {line} ({cid}): unknown term letters {', '.join(sorted(bad))}")
        cif = yn(r, "critical_or_important", line)
        ra = yn(r, "risk_assessment", line)
        sub = yn(r, "subcontractors", line, True)
        subst = yn(r, "substitutable", line, True)
        exitp = norm(r.get("exit_plan")).lower() or "none"
        if exitp not in {"tested", "documented", "none"}:
            raise ValueError(f"row {line} exit_plan: '{exitp}' must be tested, documented or none")
        country = norm(r.get("provider_country")).upper()
        prov = norm(r.get("provider"))

        if not norm(r.get("provider_lei")):
            add("HIGH", "NO_LEI", "provider has no LEI or EUID: the register templates identify every provider by it", "ITS 2024/2956")
        if cif is None:
            add("BLOCKER", "CIF_NOT_ASSESSED", "critical_or_important not assessed: you cannot tell which Art 30 terms apply", "DORA Art 28(3), Art 3(22)")
        miss2 = sorted(set(ART30_2) - t2)
        if miss2:
            add("HIGH", "ART30_2_MISSING", "missing " + "; ".join(f"({k}) {ART30_2[k]}" for k in miss2), "DORA Art 30(2)")
        if cif == "yes":
            miss3 = sorted(set(ART30_3) - t3)
            if miss3:
                add("BLOCKER", "ART30_3_MISSING", "contract supports a critical or important function but lacks " + "; ".join(f"({k}) {ART30_3[k]}" for k in miss3), "DORA Art 30(3)")
            if exitp == "none":
                add("BLOCKER", "NO_EXIT_PLAN", "no exit strategy for a critical or important function", "DORA Art 28(8)")
            elif exitp == "documented":
                add("MEDIUM", "EXIT_NOT_TESTED", "exit plan documented but not tested; Art 28(8) requires it be realistic, feasible and adequately tested", "DORA Art 28(8)")
            if ra != "yes":
                add("HIGH", "NO_RISK_ASSESSMENT", "no recorded pre-contract risk assessment and due diligence", "DORA Art 28(4)")
            if sub in (None, "unknown"):
                add("HIGH", "SUBCONTRACTING_UNKNOWN", "subcontracting chain unknown for a critical or important function", "DORA Art 29(2), Art 30(2)(a)")
            if country and country not in EEA:
                add("MEDIUM", "THIRD_COUNTRY", f"provider in {country} supports a critical or important function: assess insolvency law, data recovery and supervisory access", "DORA Art 29(2)")
            if subst in ("no", "unknown"):
                nonsub.append(cid)
            cif_by_provider.setdefault(prov, []).append(cid)
        rev = norm(r.get("last_review"))
        if rev:
            try:
                d = dt.date.fromisoformat(rev)
            except ValueError:
                raise ValueError(f"row {line} last_review: '{rev}' is not YYYY-MM-DD")
            if (today - d).days > review_months * 30.4:
                add("MEDIUM", "REVIEW_STALE", f"last reviewed {rev}, more than {review_months} months ago; the register is kept up to date", "DORA Art 28(3)")
        else:
            add("MEDIUM", "NO_REVIEW_DATE", "no last_review date", "DORA Art 28(3)")
        out.append({"contract_id": cid, "provider": prov, "critical_or_important": cif, "findings": fs})

    portfolio = []
    for prov, cids in cif_by_provider.items():
        if len(cids) >= 2:
            portfolio.append({"severity": "MEDIUM", "code": "CONCENTRATION",
                              "message": f"{prov} supports critical or important functions under {len(cids)} contracts ({', '.join(cids)}): assess ICT concentration risk",
                              "ref": "DORA Art 29(1)"})
    if nonsub:
        portfolio.append({"severity": "MEDIUM", "code": "NOT_SUBSTITUTABLE",
                          "message": f"no confirmed substitute for {', '.join(nonsub)}: weigh this in the concentration assessment and the exit plan",
                          "ref": "DORA Art 29(1)(a)"})
    counts = {s: 0 for s in SEVERITY_ORDER}
    for f in [f for c in out for f in c["findings"]] + portfolio:
        counts[f["severity"]] += 1
    verdict = "BLOCKED" if counts["BLOCKER"] else "GAPS" if counts["HIGH"] or counts["MEDIUM"] else "CLEAN"
    return {"verdict": verdict, "as_of": today.isoformat(),
            "summary": {"contracts": len(out), "critical_or_important": sum(1 for c in out if c["critical_or_important"] == "yes"), "findings": counts},
            "contracts": out, "portfolio": portfolio}


def render(o):
    lines = [f"DORA register of information: {o['verdict']}  (as of {o['as_of']})", ""]
    for c in o["contracts"]:
        tag = {"yes": "CIF", "no": "non-CIF", None: "UNASSESSED"}[c["critical_or_important"]]
        lines.append(f"- {c['contract_id']} {c['provider']} [{tag}]" + ("  ok" if not c["findings"] else ""))
        for f in sorted(c["findings"], key=lambda f: SEVERITY_ORDER.index(f["severity"])):
            lines.append(f"    {f['severity']:<7} {f['code']}: {f['message']} [{f['ref']}]")
    if o["portfolio"]:
        lines += ["", "Portfolio:"] + [f"    {f['severity']:<7} {f['code']}: {f['message']} [{f['ref']}]" for f in o["portfolio"]]
    s = o["summary"]
    lines += ["", f"{s['contracts']} contracts, {s['critical_or_important']} supporting critical or important functions. Findings: "
              + ", ".join(f"{k} {v}" for k, v in s["findings"].items())]
    lines += ["", f"Rules last verified {RULES_VERIFIED}. Not legal advice: confirm with counsel or the competent authority."]
    return "\n".join(lines)


EXIT = {"CLEAN": 0, "GAPS": 2, "BLOCKED": 4}


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__.split("\n\n")[0],
                                epilog="Exit codes: 0 clean, 2 gaps, 3 invalid input, 4 blocked.")
    p.add_argument("--register", help="register CSV (columns in the module docstring)")
    p.add_argument("--as-of", help="evaluation date YYYY-MM-DD (default: today)")
    p.add_argument("--review-months", type=int, default=12, help="flag contracts not reviewed within this many months (default 12)")
    p.add_argument("--list-terms", action="store_true", help="print the Art 30(2) and 30(3) term letters and exit")
    p.add_argument("--sample", action="store_true", help="run on a built-in example register")
    p.add_argument("--output", choices=["text", "json"], default="text")
    p.add_argument("--json", action="store_true", help="shorthand for --output json")
    a = p.parse_args(argv)
    if a.json:
        a.output = "json"
    if a.list_terms:
        print("Art 30(2), every contract:")
        print("\n".join(f"  {k}  {v}" for k, v in ART30_2.items()))
        print("Art 30(3), contracts supporting critical or important functions:")
        print("\n".join(f"  {k}  {v}" for k, v in ART30_3.items()))
        return 0
    try:
        if a.review_months < 1:
            raise ValueError("--review-months must be at least 1")
        if a.sample:
            text, today = SAMPLE, dt.date(2026, 11, 17)
        else:
            if not a.register:
                p.print_usage(sys.stderr)
                print("error: give --register or --sample", file=sys.stderr)
                return 3
            with open(a.register, newline="", encoding="utf-8-sig") as fh:
                text = fh.read()
            today = dt.date.fromisoformat(a.as_of) if a.as_of else dt.date.today()
        o = run(text, today, a.review_months)
    except (OSError, ValueError, csv.Error) as e:
        if a.output == "json":
            print(json.dumps({"verdict": "INVALID_INPUT", "errors": [str(e)]}, indent=2))
        else:
            print(f"error: {e}", file=sys.stderr)
        return 3
    print(json.dumps(o, indent=2) if a.output == "json" else render(o))
    return EXIT[o["verdict"]]


if __name__ == "__main__":
    sys.exit(main())
```
