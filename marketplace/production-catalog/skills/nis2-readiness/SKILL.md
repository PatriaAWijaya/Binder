---
name: nis2-readiness
description: "Use when a cyberattack, ransomware or outage hits a hospital, utility, transport, digital-infrastructure or other EU company and it must report under NIS2 (Directive 2022/2555) or German NIS2UmsuCG/BSIG \u2014 24h early warning, 72h notification, one-month final report. Also for essential/important entity status, BSI registration, management liability/training (Art. 20), an Article 21 gap analysis, or an incident triggering DORA, CRA or GDPR reports. Four deterministic scripts with cited articles."
argument-hint: "[entities CSV | incident log CSV | Article 21 assessment CSV | profile JSON]"
license: MIT
metadata:
  version: 1.0.0
  build_pattern: "Four deterministic stdlib scripts with blocking exit codes (Art 2/3 scope classifier, Art 23 incident clock, Art 21 + Implementing Regulation 2024/2690 gap check, cross-regime router for NIS2/DORA/CRA/GDPR); rules from Directive (EU) 2022/2555, Implementing Regulation (EU) 2024/2690 and the German NIS2UmsuCG (BSIG 2025)"
  distinct_from: "dora-readiness (financial entities, lex specialis); cra-readiness (product law, not entity law); information-security-manager-iso27001 (management system, not the legal duty); gdpr-dsgvo-expert (personal-data breaches)"
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `references/article21_measures.md`
- `references/incident_reporting_article23.md`
- `references/scope_and_registration.md`
- `assets/assessment.example.csv`
- `assets/entities.example.csv`
- `assets/incident_runbook.md`
- `assets/incidents.example.csv`
- `assets/profile.example.json`
- `scripts/art21_gap_check.py`
- `scripts/eu_cyber_regime_router.py`
- `scripts/nis2_incident_clock.py`
- `scripts/nis2_scope_classifier.py`

Save the scripts together in one folder before running them.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.

- None. Every file in the upstream skill directory other than SKILL.md is inlined above.


# NIS2 Readiness

> **Portability:** 4 stdlib scripts, no network, nothing submitted anywhere. Fill CSVs, run, keep the output as evidence.
> **Not legal advice.** Member State transpositions differ; the national authority decides on designation and significance.

NIS2 is an entity duty, not a product duty. It catches medium and large
companies in the 18 Annex I/II sectors, plus some of any size (DNS, TLD, trust
services, public e-comms, sole providers). Management bodies approve and
oversee the measures and can be held liable (Art 20). Germany's NIS2UmsuCG has
applied since 6 December 2025: register with the BSI within three months
(BSIG §33). Teams fail the same ways: they size the group instead of the
entity, nobody records when they became aware, the 72-hour notification is
mistaken for the last report, and DORA entities report twice.

## Workflow

```bash
# 0 - One event, several laws: which clocks run and who gets what?
python3 the `scripts/eu_cyber_regime_router.py` section below --profile assets/profile.example.json
# 1 - Scope: essential, important, or out? Which authority, which register?
python3 the `scripts/nis2_scope_classifier.py` section below --entities assets/entities.example.csv
# 2 - Report: is an early warning, notification or final report due now?
python3 the `scripts/nis2_incident_clock.py` section below --incidents assets/incidents.example.csv
# 3 - Measures: what blocks the Article 21 baseline?
python3 the `scripts/art21_gap_check.py` section below --assessment assets/assessment.example.csv [--digital-provider]
```

Run step 2 first whenever an incident is live: it is the only step with a
24-hour deadline. `--list-sectors`, `--list-special`, `--list` and `--template`
print the Annex I/II sectors, size-independent flags and the 30 assessment ids.

## The gates block on (exit 4)

1. An entity with no size data: size decides essential vs important vs out (Art 2(1), Art 3; Rec 2003/361).
2. A report past its deadline, or significance still unassessed 24 h after awareness (Art 23(3)-(4)).
3. An Article 21 measure NOT MET, or an id left unassessed (Art 21(2)(a)-(j)).

## Hard rules

- **Size the entity, not the group,** but count partner and linked enterprises as Rec 2003/361 does; say which figures you used.
- **Awareness is evidence.** No logged awareness time means the clock runs from detection.
- **72 hours is not the end.** A final report is due one month after the notification; a progress report if handling is still open.
- **DORA wins for financial entities** (Art 4 lex specialis): route them to `dora-readiness`, and check whether the Member State wants a copy to the CSIRT (DORA Art 19(1)).
- **Digital providers use 2024/2690.** DNS, TLD, cloud, data centres, CDNs, MSPs, MSSPs, marketplaces, search, social networks and trust services: pass `--digital-provider` for the Annex section behind each measure and the Art 3 significance thresholds.
- **Never submit for the user.** The scripts prepare; a named person reports to the CSIRT or authority (in Germany, the BSI portal).

## Scripts

| Script | Role | Exit codes |
|---|---|---|
| the `scripts/nis2_scope_classifier.py` section below | Sector (Annex I/II), size (Rec 2003/361), essential/important (Art 3), size-independent cases (Art 2(2)), DORA overlap, jurisdiction (Art 26), registration (Art 27; BSIG §33) | 0 · 2 findings · 3 bad input · 4 blocked |
| the `scripts/nis2_incident_clock.py` section below | Significance (Art 23(3); 2024/2690 Arts 3-14), 24h / 72h / one-month deadlines, report content, recipients informed (Art 23(1)) | 0 on time · 2 open · 3 · 4 overdue |
| the `scripts/art21_gap_check.py` section below | 30 ids: governance (Art 20), Art 21(2)(a)-(j), reporting, registration; 2024/2690 Annex mapping | 0 ready · 2 gaps · 3 · 4 blocked |
| the `scripts/eu_cyber_regime_router.py` section below | NIS2 / DORA / CRA / GDPR for one entity and event, parallel clocks, open questions | 0 · 2 open questions · 3 |

All support `--help`, `--sample` and `--output json`.

## References and assets

- the `references/scope_and_registration.md` section below — sectors, size rules, essential vs important, jurisdiction, German BSIG thresholds and §33 registration, fines (7 sources)
- the `references/incident_reporting_article23.md` section below — significance, the three reports, 2024/2690 thresholds, overlap with DORA, CRA and GDPR (7 sources)
- the `references/article21_measures.md` section below — each measure with typical evidence and the 2024/2690 Annex section (6 sources)
- the `assets/incident_runbook.md` section below — standing set-up and per-incident record
- the `assets/entities.example.csv` section below, the `assets/incidents.example.csv` section below, the `assets/assessment.example.csv` section below, the `assets/profile.example.json` section below — input formats

## references/article21_measures.md (inlined)

# NIS2 Article 21 measures and evidence

> Rules last verified 2026-11-26 (pending amendments added; in-force rules unchanged since 2026-11-17) against the EUR-Lex texts cited below. Re-check before relying on a deadline or threshold.

The ten measures every essential and important entity must take, with what an
auditor usually asks to see, and the Annex section of Implementing Regulation
2024/2690 that makes each concrete for digital providers.

Confidence: 🟢 legal text · 🟡 authority guidance · 🔴 our reading, typical evidence only

## Governance (Art 20)

| id | Requirement | Typical evidence | Source |
|---|---|---|---|
| GOV-1 | Management body approves the measures | board resolution with date | 🟢 Art 20(1) |
| GOV-2 | Management body oversees implementation | recurring board agenda item, CISO reports | 🟢 Art 20(1) |
| GOV-3 | Management body members trained | training records per member | 🟢 Art 20(2) |
| GOV-4 | Staff offered similar training regularly | training plan and attendance | 🟢 Art 20(2) |

## Article 21(2)

| Letter | Measure | Typical evidence | 2024/2690 Annex |
|---|---|---|---|
| (a) | Policies on risk analysis and information system security | approved policy set, risk register | 1, 2 |
| (b) | Incident handling | incident procedure, logs, post-incident reviews | 3 |
| (c) | Business continuity, backup management, disaster recovery, crisis management | BCP, restore tests, crisis exercise reports | 4 |
| (d) | Supply chain security, incl. supplier relationships | supplier inventory, security clauses, supplier assessments | 5 |
| (e) | Security in acquisition, development and maintenance, incl. vulnerability handling and disclosure | SDLC policy, patch SLAs, disclosure policy | 6 |
| (f) | Policies to assess effectiveness of the measures | internal audit plan, metrics, test results | 7 |
| (g) | Basic cyber hygiene and training | awareness programme, hygiene baseline | 8 |
| (h) | Cryptography and, where appropriate, encryption | crypto policy, key management | 9 |
| (i) | HR security, access control policies, asset management | joiner/mover/leaver process, access reviews, asset inventory | 10, 11, 12 |
| (j) | MFA or continuous authentication, secured voice/video/text, secured emergency communications | MFA coverage report, secure channels | 11 |

Annex 13 (environmental and physical security) is required by Art 21(1)'s
all-hazards approach and checked as `P-1`. 🟢 Art 21(1); 2024/2690 Annex 13

Measures must be proportionate to exposure, size, likelihood and severity, and
take account of the state of the art and relevant European and international
standards. 🟢 Art 21(1)

## Where the gate is strict

- Only GOV-4 and the (j) items accept `NA`: everything else applies to every entity. 🔴 our reading of Art 21(2) ("at least")
- `PARTIAL` is a HIGH finding, `NOT_MET` a BLOCKER, `MET` without evidence or owner a MEDIUM.
- Supply chain (d) means *your* suppliers' security, including the ENISA coordinated risk assessments of critical supply chains. 🟢 Art 21(3), Art 22

## Mapping to ISO/IEC 27001:2022

Most measures map to Annex A controls, but certification alone does not prove
NIS2 compliance: management approval and liability (Art 20) and reporting
(Art 23) sit outside 27001. 🟡 ENISA mapping tables · 🔴

## Sources

1. Directive (EU) 2022/2555, Arts 20-22 — https://eur-lex.europa.eu/eli/dir/2022/2555/oj
2. Implementing Regulation (EU) 2024/2690, Annex — https://eur-lex.europa.eu/eli/reg_impl/2024/2690/oj
3. ENISA, Technical implementation guidance (June 2025) 🟡 — https://www.enisa.europa.eu/
4. ISO/IEC 27001:2022, Annex A
5. NIS2UmsuCG, BGBl. 2025 I Nr. 301 (BSIG §§30, 38)
6. BSI IT-Grundschutz-Kompendium (mapping aid) 🟡 — https://www.bsi.bund.de/

## references/incident_reporting_article23.md (inlined)

# NIS2 Article 23: significant incidents and the three reports

> Rules last verified 2026-11-26 (pending amendments added; in-force rules unchanged since 2026-11-17) against the EUR-Lex texts cited below. Re-check before relying on a deadline or threshold.

Confidence: 🟢 legal text · 🟡 authority guidance · 🔴 our reading, check with counsel

## What is significant (Art 23(3))

An incident is significant if it has caused or can cause **severe operational
disruption of the services or financial loss** for the entity, or has affected
or can affect **other natural or legal persons by causing considerable
material or non-material damage**. 🟢 Art 23(3)

For DNS, TLD, cloud, data centre, CDN, MSP, MSSP, marketplaces, search, social
networks and trust services, Implementing Regulation 2024/2690 makes this
concrete. An incident is significant if any of these holds 🟢 2024/2690 Art 3(1):

- financial loss above EUR 500 000 or 5% of annual turnover, whichever is lower;
- exfiltration of trade secrets;
- death, or considerable damage to a person's health;
- successful, suspectedly malicious and unauthorised access that may cause severe disruption;
- a sector-specific threshold in Arts 5-14 (e.g. a cloud service fully unavailable for more than 30 minutes).

Recurring incidents (twice in six months, same apparent root cause) that are
significant together count as one 🟢 2024/2690 Art 4. Scheduled maintenance is
not an incident for this purpose 🟢 2024/2690 Art 3(2).

## The reports

| Report | Deadline | Content | Source |
|---|---|---|---|
| Early warning | within 24 h of becoming aware | suspected unlawful or malicious cause? cross-border impact? | 🟢 Art 23(4)(a) |
| Incident notification | within 72 h of becoming aware (24 h for trust service providers on trust-service incidents) | update, initial assessment of severity and impact, indicators of compromise | 🟢 Art 23(4)(b) |
| Intermediate report | on request of the CSIRT or authority | status updates | 🟢 Art 23(4)(c) |
| Final report | one month after the notification | detailed description, severity and impact, type of threat or root cause, mitigation applied and ongoing, cross-border impact | 🟢 Art 23(4)(d) |
| Progress report | instead of the final, if the incident is ongoing at one month; final then due one month after handling ends | | 🟢 Art 23(4)(e) |

Recipients are informed of significant incidents likely to affect their
services "without undue delay", and of measures they can take for significant
cyber threats. 🟢 Art 23(1)-(2)

"Becoming aware" is not the first alert: it is when the entity has reasonable
certainty a significant incident occurred 🔴 (our reading; check your
authority's guidance). The scripts therefore ask for both
detection and awareness times and fall back to detection when awareness is
missing. 🔴

## Overlaps for one event

| Law | Trigger | First deadline | Recipient |
|---|---|---|---|
| NIS2 | significant incident | 24 h after awareness | CSIRT or competent authority |
| DORA (financial entities, replaces NIS2 Art 23) | major ICT incident | 4 h after classification, at most 24 h after awareness | financial competent authority (copy to CSIRT if the Member State requires, DORA Art 19(1)) |
| CRA (manufacturer of the affected product) | actively exploited vulnerability or severe incident affecting the product | 24 h after awareness | coordinator CSIRT + ENISA via the SRP |
| GDPR | personal-data breach likely to result in a risk | 72 h after awareness | data protection authority (Art 33); data subjects if high risk (Art 34) |

`eu_cyber_regime_router.py` lays these clocks side by side for one entity and
one event. Who reports is set by each law; one event can create four reports. 🟢

## Pending changes to watch (none in force)

- **Digital Omnibus** (COM(2025) 837, 19 Nov 2025, procedure 2025/0360(COD)).
  The Commission proposed one EU entry point run by ENISA. The Council's mandate
  (Coreper, 21 Oct 2026) replaces it with a **national single entry point** in
  each Member State plus an ENISA information point that cannot accept
  notifications; NIS2 Art 23(1) would route reports "via" that national point;
  the GDPR Art 33 deadline would move to 96 h and apply only to breaches likely
  to result in a high risk; amended Art 23 and GDPR Art 33 would apply 18 months
  after entry into force, the national entry point after 30 🟡 (regreportingdesk.com,
  diesec.com, nicfab.eu, Oct-Nov 2026). Parliament (ITRE/LIBE) has not voted;
  a committee vote is expected in early 2027. Keep today's 24 h / 72 h / one
  month clock and today's recipients.
- **Targeted NIS2 amendments** (COM(2026) 13, 20 Jan 2026, with the Cybersecurity
  Act 2 proposal). Adds harmonised ransomware data in new Art 23(12)-(13), with
  ransom details shared only on request; the 24 h / 72 h / one-month deadlines do
  not change 🟡 (Aegister, 13 Oct 2026). Not adopted: no Council general approach
  and no Parliament committee vote as of October 2026. 🔴 The Council's omnibus
  text and this proposal both use the number Art 23(12) for different content;
  the final numbering will come out of the trilogues.

`eu_cyber_regime_router.py` encodes the rules in force only.

## Penalties for missing a report

Failing Art 23 is a breach sanctioned under Art 34 (see the scope reference for
ceilings). Germany: BSIG §65. 🟢

## Sources

1. Directive (EU) 2022/2555, Arts 23, 34 — https://eur-lex.europa.eu/eli/dir/2022/2555/oj
2. Implementing Regulation (EU) 2024/2690, Arts 3-14 — https://eur-lex.europa.eu/eli/reg_impl/2024/2690/oj
3. Regulation (EU) 2022/2554 (DORA), Art 19 — https://eur-lex.europa.eu/eli/reg/2022/2554/oj
4. Regulation (EU) 2024/2847 (CRA), Art 14 — https://eur-lex.europa.eu/eli/reg/2024/2847/oj
5. Regulation (EU) 2016/679 (GDPR), Arts 33-34 — https://eur-lex.europa.eu/eli/reg/2016/679/oj
6. NIS2UmsuCG, BGBl. 2025 I Nr. 301 (BSIG §32)
7. ENISA, NIS2 technical implementation guidance for 2024/2690 (2025) 🟡 — https://www.enisa.europa.eu/
8. Digital Omnibus COM(2025) 837 and Council mandate of 21 Oct 2026 (doc 14756/26), as summarised by regreportingdesk.com (Nov 2026), diesec.com (27 Oct 2026) and nicfab.eu (21 Oct 2026) — secondary
9. Proposal for a Directive amending Directive (EU) 2022/2555, COM(2026) 13, 20 Jan 2026, as summarised by Aegister (13 Oct 2026), Clifford Chance (2 Feb 2026) and Mayer Brown (20 Feb 2026) — secondary

## references/scope_and_registration.md (inlined)

# NIS2 scope, entity category and registration

> Rules last verified 2026-11-26 (pending amendments added; in-force rules unchanged since 2026-11-17) against the EUR-Lex texts cited below. Re-check before relying on a deadline or threshold.

Who NIS2 catches, as which category, under which Member State, and what the
German transposition adds. From Directive (EU) 2022/2555 unless marked otherwise.

Confidence: 🟢 legal text · 🟡 authority guidance (official, non-binding) · 🔴 our reading, check with counsel

## The three questions, in order

1. **Sector.** Is the entity in an Annex I (11 sectors of high criticality) or Annex II (7 other critical sectors) sector and sub-sector? 🟢 Art 2(1)
2. **Size.** Is it at least medium-sized under Recommendation 2003/361 (50+ staff, or turnover above EUR 10m and balance sheet above EUR 10m), counting partner and linked enterprises? 🟢 Art 2(1); Rec 2003/361 Annex Arts 2-6
3. **Size-independent cases.** Public e-comms providers, trust service providers, TLD registries, DNS providers, domain registration services, sole providers of an essential service, entities whose disruption would have significant impact, critical entities under the CER Directive, and public administration are in scope whatever their size. 🟢 Art 2(2)-(4)

A small entity in an Annex sector is out of scope unless one of the size-independent cases applies. Member States may still designate it. 🟢 Art 2(2)(b)-(e)

## Essential or important (Art 3)

| Essential (Art 3(1)) | Basis |
|---|---|
| Annex I entities that exceed the medium-sized ceilings (250+ staff, or turnover above EUR 50m and balance sheet above EUR 43m) | 🟢 Art 3(1)(a) |
| Qualified trust service providers, TLD registries and DNS service providers, any size | 🟢 Art 3(1)(b) |
| Public e-comms providers that are medium-sized | 🟢 Art 3(1)(c) |
| Central government public administration | 🟢 Art 3(1)(d) |
| Entities a Member State identifies as essential | 🟢 Art 3(1)(e) |
| CER critical entities | 🟢 Art 3(1)(f) |
| Former NIS1 operators of essential services, if the Member State so decides | 🟢 Art 3(1)(g) |

Everything else in scope is **important** 🟢 Art 3(2). The difference is supervision (ex ante for essential, ex post for important, Arts 32-33) and the fine ceiling (below). The Article 21 measures and Article 23 reporting apply to both. 🟢 Arts 21, 23

## Jurisdiction and registration

- An entity falls under the Member State where it is established. DNS, TLD, domain registration, cloud, data centre, CDN, MSP, MSSP, marketplaces, search and social networks fall under the Member State of their **main establishment** in the EU. 🟢 Art 26(1)-(2)
- Member States had to list essential and important entities by 17 April 2025; entities supply name, address, contacts, sector, Member States served and IP ranges, and report changes within two weeks. 🟢 Art 3(3)-(4)
- The digital providers in Art 26(1)(b) register with ENISA's registry via their national authority. 🟢 Art 27

## Germany: NIS2UmsuCG (BSIG 2025)

- In force **6 December 2025** (BGBl. 2025 I Nr. 301). 🟢
- Categories: *besonders wichtige Einrichtungen* (250+ staff, or turnover above EUR 50m **and** balance sheet above EUR 43m, in Annex 1 sectors) and *wichtige Einrichtungen* (50+ staff, or turnover above EUR 10m and balance sheet above EUR 10m, in Annex 1 or 2). 🟢 BSIG §28
- **Register with the BSI within three months** of falling in scope; the BSI portal opened on 6 January 2026. 🟢 BSIG §33 · 🟡 BSI announcement
- Reporting: 24 h early warning, 72 h notification, final report after one month. 🟢 BSIG §32
- Management must approve and oversee the measures and attend training. 🟢 BSIG §38

## Fines (Art 34)

| Category | Ceiling (whichever is higher) |
|---|---|
| Essential | at least EUR 10m or 2% of worldwide annual turnover | 🟢 Art 34(4) |
| Important | at least EUR 7m or 1.4% of worldwide annual turnover | 🟢 Art 34(5) |

Germany mirrors these (BSIG §65). 🟢 Management bodies can be held liable and, for essential entities, temporarily barred. 🟢 Art 32(5)

## Pending scope changes (proposal, not law)

COM(2026) 13 (20 Jan 2026) would make **small mid-caps** (Recommendation (EU)
2025/1099: fewer than 750 staff and turnover up to EUR 150m or balance sheet up
to EUR 129m) important rather than essential entities by default; take micro
and small DNS providers and electricity producers up to 1 MW out of scope; bring
in EU Digital Identity Wallet and European Business Wallet providers and
submarine data-transmission operators regardless of size; and give ENISA a
registry of all essential and important entities, with changes notified within
two weeks 🟡 (Aegister, Mayer Brown). Transposition would be 12 months after
entry into force. It is in committee in Parliament and not agreed in Council
as of October 2026, so `nis2_scope_classifier.py` classifies on Art 3 as it
stands. 🔴 A firm of 300-749 staff that plans for "essential" today may end up
"important": plan to the current text and note the change in the register.

## Transposition status

The Commission sent reasoned opinions to 19 Member States on 7 May 2025 and
referred Ireland, Spain, France and the Netherlands to the Court of Justice on
8 July 2026 for failing to notify transposition 🟡 (Commission press release as
reported by Brandefense, Oct 2026). In a Member State without a transposing law,
NIS2 obligations do not bind entities directly 🔴 (directives need
transposition; check whether the national NIS1 law still applies), but the
size and sector test does not change.

## Where the scripts draw a line

- `nis2_scope_classifier.py` refuses to classify without employees or financials (exit 4): guessing size is the most common scoping error. 🔴
- Financial entities under DORA get a `DORA_LEX_SPECIALIS` finding: DORA's ICT risk and reporting rules replace Articles 21 and 23. 🟢 NIS2 Art 4; DORA Art 1(2)
- Member State options (designation, NIS1 operators) come back as `MS_OPTION`, not a verdict. 🔴

## Sources

1. Directive (EU) 2022/2555 (NIS2), OJ L 333, 27.12.2022 — https://eur-lex.europa.eu/eli/dir/2022/2555/oj
2. Commission Recommendation 2003/361/EC on SME definition — https://eur-lex.europa.eu/eli/reco/2003/361/oj
3. Commission Implementing Regulation (EU) 2024/2690 — https://eur-lex.europa.eu/eli/reg_impl/2024/2690/oj
4. Regulation (EU) 2022/2554 (DORA), Art 1(2) — https://eur-lex.europa.eu/eli/reg/2022/2554/oj
5. NIS2UmsuCG, BGBl. 2025 I Nr. 301 (BSIG §§28, 32, 33, 38, 65)
6. BSI, NIS-2 registration and reporting information — https://www.bsi.bund.de/
7. European Commission, NIS2 Directive policy page and FAQs 🟡 — https://digital-strategy.ec.europa.eu/en/policies/nis2-directive
8. Proposal COM(2026) 13 amending Directive (EU) 2022/2555 (20 Jan 2026), as summarised by Aegister (13 Oct 2026) and Mayer Brown (20 Feb 2026) — secondary
9. Brandefense, *NIS2 transposition status 2026* (updated 17 Oct 2026), citing the Commission's 8 July 2026 infringement package — secondary

## assets/assessment.example.csv (inlined)

```csv
id,status,evidence,owner,notes
GOV-1,MET,Board minutes 2026-03-12 item 4,CISO,
GOV-2,MET,Board minutes 2026-03-12; quarterly CISO report,CISO,
GOV-3,NOT_MET,,CISO,
GOV-4,MET,LMS,CISO,
RSK-1,MET,Risk register v7,CISO,
A,MET,ISMS policy v3.2,CISO,
B,MET,IR plan v2,CISO,
C-1,MET,Backup SOP v4, restore test 2026-09,CISO,
C-2,MET,DR plan v2, failover test 2026-06,CISO,
C-3,MET,Crisis plan v1,CISO,
D-1,MET,Supplier policy v2,CISO,
D-2,PARTIAL,,CISO,
D-3,PARTIAL,,CISO,
E-1,MET,SDLC standard v5,CISO,
E-2,PARTIAL,,CISO,
F,PARTIAL,,CISO,
G-1,MET,Hygiene baseline v1,CISO,
G-2,MET,LMS completion 2026 Q3 92%,CISO,
H,MET,Crypto policy v1,CISO,
I-1,MET,HR security SOP,CISO,
I-2,MET,IAM policy v3,CISO,
I-3,MET,CMDB export 2026-10,CISO,
P-1,MET,,CISO,
J-1,MET,,CISO,
J-2,NA,,CISO,
J-3,NA,,CISO,
COR-1,MET,CAPA log,CISO,
REP-1,NOT_MET,,CISO,
REP-2,MET,Customer comms SOP,CISO,
REG-1,MET,BSI registration receipt 2026-02-20,CISO,
```

## assets/entities.example.csv (inlined)

```csv
name,sector,employees,turnover_eur_m,balance_eur_m,special,member_states,main_establishment,dora_entity
Stadtwerke Nord GmbH,energy-electricity,420,180,210,critical-entity,DE,DE,no
CloudNest SaaS GmbH,digital-infrastructure,85,14,11,,DE AT FR,DE,no
OrthoParts Manufacturing,manufacturing-medical-devices,130,28,19,,DE,DE,no
TrustSign QTSP,digital-infrastructure,12,2,1,qtsp,DE NL,DE,no
Regionalbank Mitte AG,banking,900,310,4200,,DE,DE,yes
Kleine Praxis Software,health,18,3,2,,DE,DE,no
FreshFood Logistik,food,,,,,DE,DE,no
```

## assets/incident_runbook.md (inlined)

# NIS2 significant incident runbook

Fill the standing part once; copy the per-incident part for each incident.
Deadlines: Directive (EU) 2022/2555 Art 23(4); Germany BSIG §32.

## Standing set-up

| Item | Value |
|---|---|
| Category (essential / important) and Member State of jurisdiction (Art 26) | |
| CSIRT or authority and reporting channel (Germany: BSI portal) | |
| Registration done? date and reference (Art 27; BSIG §33) | |
| Digital provider under 2024/2690? (DNS, TLD, cloud, DC, CDN, MSP, MSSP, marketplace, search, social, trust) | |
| Also under DORA, CRA or GDPR? (run `eu_cyber_regime_router.py`) | |
| Who decides significance (name, deputy) | |
| Who submits (name, deputy) | |
| Who informs recipients of the service (Art 23(1)) | |

## Per incident

| Step | Time (with offset) | Who | Note |
|---|---|---|---|
| Detected | | | |
| Aware (significant incident with reasonable certainty) | | | starts all clocks |
| Significance decided | | | criteria met (Art 23(3) or 2024/2690 Art 3) |
| Early warning sent | | | due aware + 24 h; malicious? cross-border? |
| Recipients informed | | | without undue delay |
| Notification sent | | | due aware + 72 h (24 h trust services) |
| Intermediate report (if requested) | | | |
| Final or progress report sent | | | due notification + 1 month |
| Handling concluded | | | final due 1 month after, if a progress report was sent |

Then run:

```bash
python scripts/nis2_incident_clock.py --incidents incidents.csv
```

## assets/incidents.example.csv (inlined)

```csv
id,entity,category,digital_provider,trust_service,detected_at,aware_at,significant,severe_disruption,damage_to_others,financial_loss_eur,annual_turnover_eur,trade_secret_exfiltration,death,health_damage,malicious_access_severe,recurring,sector_threshold_met,scheduled_maintenance,early_warning_at,notification_at,final_report_at,progress_report_at,handling_concluded_at,recipients_informed_at,malicious_suspected,cross_border,severity_impact,root_cause,mitigation
INC-41,CloudNest SaaS GmbH,important,yes,no,2026-11-14T02:10:00+01:00,2026-11-14T07:30:00+01:00,,,,40000,14000000,no,no,no,yes,no,no,no,2026-11-14T18:00:00+01:00,,,,,,yes,unknown,,,
INC-42,Stadtwerke Nord GmbH,essential,no,no,2026-11-16T21:00:00+01:00,2026-11-16T23:15:00+01:00,,yes,,,,,,,,,,,,,,,,,,,,,
INC-43,OrthoParts Manufacturing,important,no,no,2026-11-15T09:00:00+01:00,,,,,,,,,,,,,,,,,,,,,,,,
INC-44,TrustSign QTSP,essential,yes,yes,2026-10-01T10:00:00+02:00,2026-10-01T12:00:00+02:00,yes,,,,,,,,,,,,2026-10-01T20:00:00+02:00,2026-10-02T09:00:00+02:00,2026-10-30T16:00:00+01:00,,2026-10-05T12:00:00+02:00,2026-10-01T15:00:00+02:00,no,no,certificate issuance halted 3 h,HSM firmware fault,firmware rollback; vendor fix
INC-45,CloudNest SaaS GmbH,important,yes,no,2026-11-12T08:00:00+01:00,2026-11-12T09:00:00+01:00,,,,,,,,,,,,yes,,,,,,,,,,,
```

## assets/profile.example.json (inlined)

```json
{
  "name": "Nordbank AG (credit institution that also makes its own POS terminal)",
  "sector": "banking",
  "employees": 320,
  "turnover_eur_m": 95,
  "balance_eur_m": 140,
  "special": [],
  "dora_type": "credit-institution",
  "product_manufacturer": true,
  "personal_data": true,
  "event": {
    "aware_at": "2026-11-16T23:40:00+01:00",
    "service_impact": true,
    "own_product_exploited": true,
    "personal_data_affected": true,
    "clients_financial_interest": true
  }
}
```

## scripts/art21_gap_check.py (inlined — save as art21_gap_check.py to run)

```python
#!/usr/bin/env python3
"""Check an entity's NIS2 Article 20/21/23 measures before an audit or supervisory request.

Essential and important entities must take appropriate and proportionate
technical, operational and organisational measures based on an all-hazards
approach, covering at least the ten areas of Art 21(2)(a)-(j); the management
body approves and oversees them and must be trained (Art 20). This script reads
a self-assessment (one row per requirement id), refuses a file that skips any
id, and reports what blocks, what is partial, and what has no evidence.

Statuses: MET, PARTIAL, NOT_MET, NA. NA is accepted only where the text itself
is conditional ("where appropriate"); everything else applies to every entity.
Unassessed is never MET.

For DNS, TLD, cloud, data centre, CDN, MSP, MSSP, marketplace, search engine,
social network and trust service providers, Implementing Regulation (EU)
2024/2690 Annex sets the technical and methodological requirements for each
area; use --digital-provider to have the report say so per area.

Assessment CSV columns: id, status, evidence, owner, notes   (use --template for a blank file)

Deterministic, stdlib only, no network. A gap list, not an audit opinion.

Exit codes:
    0  every requirement MET with evidence
    2  PARTIAL items or MET without evidence
    3  invalid input (unknown id, missing id, bad status, NA where not allowed)
    4  any NOT_MET
"""

import argparse
import csv
import io
import json
import sys

# id, requirement, reference, NA allowed
REQS = [
    ("GOV-1", "Management body approves the cybersecurity risk-management measures", "Art 20(1)", False),
    ("GOV-2", "Management body oversees implementation and can be held liable for infringements", "Art 20(1)", False),
    ("GOV-3", "Members of the management body follow cybersecurity training", "Art 20(2)", False),
    ("GOV-4", "Similar training offered to employees on a regular basis (Member States shall encourage)", "Art 20(2)", True),
    ("RSK-1", "Measures are proportionate and based on an all-hazards approach (risk exposure, size, likelihood, severity, cost) and documented", "Art 21(1)", False),
    ("A", "Policies on risk analysis and information system security", "Art 21(2)(a)", False),
    ("B", "Incident handling (prevention, detection, response, recovery)", "Art 21(2)(b)", False),
    ("C-1", "Business continuity: backup management", "Art 21(2)(c)", False),
    ("C-2", "Business continuity: disaster recovery", "Art 21(2)(c)", False),
    ("C-3", "Crisis management", "Art 21(2)(c)", False),
    ("D-1", "Supply chain security: security aspects of relationships with direct suppliers and service providers", "Art 21(2)(d)", False),
    ("D-2", "Supplier-specific vulnerabilities, product quality, secure development practices of suppliers considered", "Art 21(3)", False),
    ("D-3", "Results of Union coordinated supply-chain risk assessments taken into account", "Art 21(3), Art 22", False),
    ("E-1", "Security in acquisition, development and maintenance of network and information systems", "Art 21(2)(e)", False),
    ("E-2", "Vulnerability handling and disclosure", "Art 21(2)(e)", False),
    ("F", "Policies and procedures to assess the effectiveness of the measures", "Art 21(2)(f)", False),
    ("G-1", "Basic cyber hygiene practices", "Art 21(2)(g)", False),
    ("G-2", "Cybersecurity training", "Art 21(2)(g)", False),
    ("H", "Policies and procedures on cryptography and, where appropriate, encryption", "Art 21(2)(h)", False),
    ("I-1", "Human resources security", "Art 21(2)(i)", False),
    ("I-2", "Access control policies", "Art 21(2)(i)", False),
    ("I-3", "Asset management", "Art 21(2)(i)", False),
    ("P-1", "Environmental and physical security of network and information systems (all-hazards: power, fire, flood, physical access)", "Art 21(1)", False),
    ("J-1", "Multi-factor or continuous authentication solutions, where appropriate", "Art 21(2)(j)", True),
    ("J-2", "Secured voice, video and text communications, where appropriate", "Art 21(2)(j)", True),
    ("J-3", "Secured emergency communication systems within the entity, where appropriate", "Art 21(2)(j)", True),
    ("COR-1", "Necessary, appropriate and proportionate corrective measures taken without undue delay on non-compliance", "Art 21(4)", False),
    ("REP-1", "Process to classify significant incidents and send the 24 h early warning and 72 h notification, with named owners", "Art 23(3)-(4)", False),
    ("REP-2", "Process to inform service recipients of significant incidents and of significant cyber threats", "Art 23(1)-(2)", False),
    ("REG-1", "Registered with the competent authority; changes notified within two weeks", "Art 3(4), Art 27", False),
]
IDS = [r[0] for r in REQS]
BY_ID = {r[0]: r for r in REQS}
STATUSES = {"MET", "PARTIAL", "NOT_MET", "NA"}
# 2024/2690 Annex sections for digital providers
ANNEX_2690 = {"A": "Annex 1-2", "B": "Annex 3", "C-1": "Annex 4", "C-2": "Annex 4", "C-3": "Annex 4",
              "D-1": "Annex 5", "D-2": "Annex 5", "E-1": "Annex 6", "E-2": "Annex 6", "F": "Annex 7",
              "G-1": "Annex 8", "G-2": "Annex 8", "H": "Annex 9", "I-1": "Annex 10", "I-2": "Annex 11",
              "I-3": "Annex 12", "P-1": "Annex 13", "J-1": "Annex 11", "RSK-1": "Annex 2", "REP-1": "Annex 3"}
SEVERITY_ORDER = ["BLOCKER", "HIGH", "MEDIUM", "INFO"]

RULES_VERIFIED = "2026-11-17"  # bump after re-checking the cited articles


def sample():
    status = {"GOV-3": "NOT_MET", "D-2": "PARTIAL", "D-3": "PARTIAL", "E-2": "PARTIAL", "J-2": "NA",
              "J-3": "NA", "F": "PARTIAL", "REP-1": "NOT_MET", "GOV-4": "MET"}
    ev = {"GOV-1": "Board minutes 2026-03-12 item 4", "GOV-2": "Board minutes 2026-03-12; quarterly CISO report",
          "RSK-1": "Risk register v7", "A": "ISMS policy v3.2", "B": "IR plan v2", "C-1": "Backup SOP v4, restore test 2026-09",
          "C-2": "DR plan v2, failover test 2026-06", "C-3": "Crisis plan v1", "D-1": "Supplier policy v2",
          "E-1": "SDLC standard v5", "G-1": "Hygiene baseline v1", "G-2": "LMS completion 2026 Q3 92%", "H": "Crypto policy v1",
          "I-1": "HR security SOP", "I-2": "IAM policy v3", "I-3": "CMDB export 2026-10", "J-1": "",
          "COR-1": "CAPA log", "REP-2": "Customer comms SOP", "REG-1": "BSI registration receipt 2026-02-20", "GOV-4": "LMS"}
    rows = ["id,status,evidence,owner,notes"]
    for i in IDS:
        rows.append(f"{i},{status.get(i, 'MET')},{ev.get(i, '')},CISO,")
    return "\n".join(rows) + "\n"


def run(text, digital):
    rows = list(csv.DictReader(io.StringIO(text)))
    if not rows:
        raise ValueError("assessment has no rows")
    if not {"id", "status"} <= set(rows[0].keys()):
        raise ValueError("assessment needs columns id,status (evidence, owner, notes optional)")
    seen, errors = {}, []
    for n, r in enumerate(rows, start=2):
        rid = (r.get("id") or "").strip().upper()
        st = (r.get("status") or "").strip().upper().replace(" ", "_")
        if rid not in BY_ID:
            errors.append(f"row {n}: unknown id '{rid}' (see --list)")
            continue
        if rid in seen:
            errors.append(f"row {n}: duplicate id {rid}")
        if st not in STATUSES:
            errors.append(f"row {n} {rid}: status '{st}' must be one of MET, PARTIAL, NOT_MET, NA")
        elif st == "NA" and not BY_ID[rid][3]:
            errors.append(f"row {n} {rid}: NA not allowed, {BY_ID[rid][2]} applies to every entity in scope")
        seen[rid] = {"status": st, "evidence": (r.get("evidence") or "").strip(), "owner": (r.get("owner") or "").strip()}
    missing = [i for i in IDS if i not in seen]
    if missing:
        errors.append(f"unassessed ids (unassessed is not MET): {', '.join(missing)}")
    if errors:
        raise ValueError("; ".join(errors))

    items, counts = [], {s: 0 for s in SEVERITY_ORDER}
    for rid, text_, ref, _ in REQS:
        s = seen[rid]
        sev = code = None
        if s["status"] == "NOT_MET":
            sev, code = "BLOCKER", "NOT_MET"
        elif s["status"] == "PARTIAL":
            sev, code = "HIGH", "PARTIAL"
        elif s["status"] == "MET" and not s["evidence"]:
            sev, code = "MEDIUM", "NO_EVIDENCE"
        elif s["status"] == "MET" and not s["owner"]:
            sev, code = "MEDIUM", "NO_OWNER"
        item = {"id": rid, "requirement": text_, "ref": ref, **s}
        if digital and rid in ANNEX_2690:
            item["detail"] = f"Implementing Regulation (EU) 2024/2690 {ANNEX_2690[rid]}"
        if sev:
            item["severity"], item["code"] = sev, code
            counts[sev] += 1
        items.append(item)
    verdict = "BLOCKED" if counts["BLOCKER"] else "GAPS" if counts["HIGH"] or counts["MEDIUM"] else "READY"
    return {"verdict": verdict, "digital_provider": digital,
            "summary": {"requirements": len(items), "met": sum(1 for i in items if i["status"] == "MET"),
                        "na": sum(1 for i in items if i["status"] == "NA"), "findings": counts},
            "items": items}


def render(out):
    lines = [f"NIS2 Art 20/21/23 gap check: {out['verdict']}", ""]
    flagged = sorted([i for i in out["items"] if i.get("severity")], key=lambda i: SEVERITY_ORDER.index(i["severity"]))
    for i in flagged:
        d = f"  -> {i['detail']}" if i.get("detail") else ""
        lines.append(f"  {i['severity']:<7} {i['id']:<6} {i['code']:<11} {i['requirement']} [{i['ref']}]{d}")
    if not flagged:
        lines.append("  no gaps")
    s = out["summary"]
    lines += ["", f"{s['met']}/{s['requirements']} MET, {s['na']} NA. Findings: " + ", ".join(f"{k} {v}" for k, v in s["findings"].items())]
    if out["digital_provider"]:
        lines.append("Digital provider: each area is specified in Implementing Regulation (EU) 2024/2690 Annex; audit against that text.")
    lines += ["", f"Rules last verified {RULES_VERIFIED}. Not legal advice: confirm with counsel or the competent authority."]
    return "\n".join(lines)


EXIT = {"READY": 0, "GAPS": 2, "BLOCKED": 4}


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__.split("\n\n")[0],
                                epilog="Exit codes: 0 ready, 2 gaps, 3 invalid input, 4 NOT_MET present.")
    p.add_argument("--assessment", help="assessment CSV: id,status,evidence,owner,notes")
    p.add_argument("--digital-provider", action="store_true", help="entity is covered by Implementing Regulation (EU) 2024/2690")
    p.add_argument("--list", action="store_true", help="print the requirement ids")
    p.add_argument("--template", action="store_true", help="print a blank assessment CSV")
    p.add_argument("--sample", action="store_true", help="run on a built-in example")
    p.add_argument("--output", choices=["text", "json"], default="text")
    p.add_argument("--json", action="store_true", help="shorthand for --output json")
    a = p.parse_args(argv)
    if a.json:
        a.output = "json"
    if a.list:
        for rid, t, ref, na in REQS:
            print(f"  {rid:<6} {t} [{ref}]{' (NA allowed)' if na else ''}")
        return 0
    if a.template:
        print("id,status,evidence,owner,notes")
        for rid in IDS:
            print(f"{rid},,,,")
        return 0
    try:
        if a.sample:
            text = sample()
        else:
            if not a.assessment:
                p.print_usage(sys.stderr)
                print("error: give --assessment, --template or --sample", file=sys.stderr)
                return 3
            with open(a.assessment, newline="", encoding="utf-8-sig") as fh:
                text = fh.read()
        out = run(text, a.digital_provider)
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

## scripts/eu_cyber_regime_router.py (inlined — save as eu_cyber_regime_router.py to run)

```python
#!/usr/bin/env python3
"""Say which EU cyber laws apply to an organisation and which reporting clocks one event starts.

One ransomware night can start four clocks with four recipients: NIS2 (24 h to
the CSIRT), DORA (4 h after classification to the financial supervisor), the
CRA (24 h to ENISA's Single Reporting Platform if your own product was the
way in) and GDPR (72 h to the data protection authority). Teams usually run
the one they know and miss the others. This router takes an organisation
profile and, optionally, an event, and returns every regime that applies, the
lex specialis rules between them, and every deadline with its recipient.

Regimes and rules
  NIS2   Directive (EU) 2022/2555: Annex I/II sector + medium or larger, or size-independent ground (Art 2)
  DORA   Regulation (EU) 2022/2554: financial entity types of Art 2(1)(a)-(t), ICT third-party providers (u)
         DORA is lex specialis to NIS2 Arts 21 and 23 for financial entities (NIS2 Art 4, recital 28)
  CRA    Regulation (EU) 2024/2847: manufacturer of a product with digital elements on the EU market;
         Article 14 reporting applies since 11 September 2026
  GDPR   Regulation (EU) 2016/679: personal data breach, Art 33 (authority) and Art 34 (data subjects)

Deadlines produced for an event (from awareness unless stated)
  NIS2 significant incident     early warning 24 h; notification 72 h; final report 1 month after notification
  DORA major ICT incident       initial 4 h after classification as major and no later than 24 h after
                                awareness; intermediate 72 h after the initial; final 1 month after the
                                last intermediate (Delegated Regulation (EU) 2025/301 Art 5)
  CRA exploited vulnerability   early warning 24 h; notification 72 h; final 14 days after a fix is available
  CRA severe incident           early warning 24 h; notification 72 h; final 1 month after notification
  GDPR personal data breach     authority 72 h unless unlikely to result in a risk; data subjects without
                                undue delay if high risk

Deterministic, stdlib only, no network. A routing aid, not legal advice: national transpositions and
the competent authority decide borderline cases.

Exit codes:
    0  routed, no event or every clock computed
    2  routed with open questions (a classification the router cannot make)
    3  invalid input
"""

import argparse
import datetime as dt
import json
import sys

NIS2_SECTORS = {
    "I": {"energy-electricity", "energy-district-heating", "energy-oil", "energy-gas", "energy-hydrogen",
          "transport-air", "transport-rail", "transport-water", "transport-road", "banking",
          "financial-market-infrastructure", "health", "drinking-water", "waste-water", "digital-infrastructure",
          "ict-service-management", "public-administration", "space"},
    "II": {"postal-courier", "waste-management", "chemicals", "food", "manufacturing-medical-devices",
           "manufacturing-electronics", "manufacturing-electrical", "manufacturing-machinery",
           "manufacturing-motor-vehicles", "manufacturing-other-transport", "digital-providers", "research"},
}
SIZE_INDEPENDENT = {"public-ecomms", "qtsp", "tsp", "tld-registry", "dns", "critical-entity", "public-admin-central",
                    "sole-provider", "disruption-impact", "critical-importance", "designated-essential"}
DORA_TYPES = {
    "credit-institution": "(a)", "payment-institution": "(b)", "aisp": "(c)", "e-money-institution": "(d)",
    "investment-firm": "(e)", "casp": "(f)", "csd": "(g)", "ccp": "(h)", "trading-venue": "(i)",
    "trade-repository": "(j)", "aifm": "(k)", "ucits-manco": "(l)", "drsp": "(m)", "insurer": "(n)",
    "insurance-intermediary": "(o)", "iorp": "(p)", "cra-agency": "(q)", "benchmark-administrator": "(r)",
    "crowdfunding": "(s)", "securitisation-repository": "(t)", "ict-tpp": "(u)",
}
H = dt.timedelta(hours=1)


def size_large_or_medium(staff, turnover, balance):
    if staff is None and (turnover is None or balance is None):
        return None
    if (staff is not None and staff >= 50) or (turnover and balance and turnover > 10 and balance > 10):
        return True
    return False


def add_month(t):
    import calendar
    y, m = (t.year + 1, 1) if t.month == 12 else (t.year, t.month + 1)
    return t.replace(year=y, month=m, day=min(t.day, calendar.monthrange(y, m)[1]))


def fmt(t):
    return t.astimezone(dt.timezone.utc).strftime("%Y-%m-%d %H:%M UTC") if isinstance(t, dt.datetime) else t


def route(p):
    regimes, questions, clocks = [], [], []
    sector = p.get("sector") or "none"
    specials = set(p.get("special") or [])
    unknown = specials - SIZE_INDEPENDENT - {"domain-registrar", "public-admin-regional", "education", "ose-nis1"}
    if unknown:
        raise ValueError(f"unknown special flag(s): {', '.join(sorted(unknown))}")
    annex = "I" if sector in NIS2_SECTORS["I"] else "II" if sector in NIS2_SECTORS["II"] else None
    if sector != "none" and not annex:
        raise ValueError(f"unknown sector '{sector}'; use a key from nis2_scope_classifier.py --list-sectors or 'none'")
    dora_type = p.get("dora_type")
    if dora_type and dora_type not in DORA_TYPES:
        raise ValueError(f"unknown DORA entity type '{dora_type}'; one of {', '.join(DORA_TYPES)}")
    is_fin = bool(dora_type) and dora_type != "ict-tpp"

    big = size_large_or_medium(p.get("employees"), p.get("turnover_eur_m"), p.get("balance_eur_m"))
    nis2 = None
    if specials & SIZE_INDEPENDENT:
        nis2 = True
    elif annex and big:
        nis2 = True
    elif annex and big is None:
        questions.append("NIS2: give headcount or turnover and balance sheet (group-adjusted); the size cap decides scope (Art 2(1))")
    elif annex:
        nis2 = False
    if nis2:
        note = "risk management Art 21 and reporting Art 23 replaced by DORA (NIS2 Art 4, recital 28); national list and registration may still apply" if is_fin else "Art 20 governance, Art 21 measures, Art 23 reporting; run nis2_scope_classifier.py for the category"
        regimes.append({"regime": "NIS2", "law": "Directive (EU) 2022/2555", "applies": True, "note": note})
    if dora_type:
        if is_fin:
            regimes.append({"regime": "DORA", "law": "Regulation (EU) 2022/2554", "applies": True,
                            "note": f"financial entity Art 2(1){DORA_TYPES[dora_type]}; check Art 2(3) exclusions and Art 16 simplified framework with dora-readiness"})
        else:
            regimes.append({"regime": "DORA", "law": "Regulation (EU) 2022/2554", "applies": True,
                            "note": "ICT third-party service provider Art 2(1)(u): bound through Art 30 contract terms with financial-entity customers, and directly overseen only if designated critical (Art 31)"})
    if p.get("product_manufacturer"):
        regimes.append({"regime": "CRA", "law": "Regulation (EU) 2024/2847", "applies": True,
                        "note": "Article 14 reporting since 11 Sep 2026; Annex I and CE marking from 11 Dec 2027; medical devices, IVDs, vehicles and marine equipment are excluded (Art 2(2)-(4))"})
    if p.get("personal_data"):
        regimes.append({"regime": "GDPR", "law": "Regulation (EU) 2016/679", "applies": True,
                        "note": "personal data breach notification Arts 33-34"})

    ev = p.get("event")
    if ev:
        aware = ev.get("aware_at")
        t0 = dt.datetime.fromisoformat(aware.replace("Z", "+00:00")) if aware else None
        if t0 is not None and t0.tzinfo is None:
            raise ValueError("event aware_at needs a UTC offset")

        def at(delta):
            return fmt(t0 + delta) if t0 else f"awareness + {int(delta.total_seconds() // 3600)} h"

        services = ev.get("service_impact")
        if nis2 and not is_fin and services:
            clocks += [
                {"regime": "NIS2", "report": "early warning", "due": at(24 * H), "to": "national CSIRT or competent authority", "ref": "NIS2 Art 23(4)(a)", "condition": "if significant (Art 23(3); 2024/2690 Art 3 for digital providers)"},
                {"regime": "NIS2", "report": "incident notification", "due": at(24 * H if "tsp" in specials or "qtsp" in specials else 72 * H), "to": "national CSIRT or competent authority", "ref": "NIS2 Art 23(4)(b)", "condition": "if significant"},
                {"regime": "NIS2", "report": "final report", "due": "1 month after the notification", "to": "national CSIRT or competent authority", "ref": "NIS2 Art 23(4)(d)", "condition": "if significant"},
            ]
        if is_fin and services:
            clocks += [
                {"regime": "DORA", "report": "initial notification", "due": f"4 h after classification as major, at the latest {at(24 * H)}", "to": "financial competent authority", "ref": "DORA Art 19(4); 2025/301 Art 5(1)", "condition": "if major under 2024/1772 Art 8"},
                {"regime": "DORA", "report": "intermediate report", "due": "72 h after the initial notification", "to": "financial competent authority", "ref": "2025/301 Art 5(1)(b)", "condition": "if major"},
                {"regime": "DORA", "report": "final report", "due": "1 month after the last intermediate report", "to": "financial competent authority", "ref": "2025/301 Art 5(1)(c)", "condition": "if major"},
            ]
            if nis2:
                questions.append("DORA + NIS2: the Member State may require copies of DORA reports to the NIS2 CSIRT (DORA Art 19(1)); the weekend extension of 2025/301 Art 5(4) does not apply to NIS2 entities' initial and intermediate reports (Art 5(5))")
            if services and ev.get("clients_financial_interest"):
                clocks.append({"regime": "DORA", "report": "inform clients", "due": "without undue delay", "to": "affected clients", "ref": "DORA Art 19(3)", "condition": "major incident affecting clients' financial interests"})
        if p.get("product_manufacturer") and ev.get("own_product_exploited"):
            clocks += [
                {"regime": "CRA", "report": "early warning", "due": at(24 * H), "to": "CSIRT coordinator + ENISA via the Single Reporting Platform", "ref": "CRA Art 14(2)(a)/(4)(a)", "condition": "actively exploited vulnerability or severe incident in your product"},
                {"regime": "CRA", "report": "notification", "due": at(72 * H), "to": "CSIRT coordinator + ENISA via the Single Reporting Platform", "ref": "CRA Art 14(2)(b)/(4)(b)", "condition": ""},
                {"regime": "CRA", "report": "final report", "due": "14 days after a fix is available (vulnerability) or 1 month after the notification (incident)", "to": "CSIRT coordinator + ENISA", "ref": "CRA Art 14(2)(c)/(4)(c)", "condition": ""},
            ]
        if p.get("personal_data") and ev.get("personal_data_affected"):
            clocks += [
                {"regime": "GDPR", "report": "breach notification", "due": at(72 * H), "to": "lead supervisory authority", "ref": "GDPR Art 33(1)", "condition": "unless unlikely to result in a risk; a processor tells the controller without undue delay (Art 33(2))"},
                {"regime": "GDPR", "report": "inform data subjects", "due": "without undue delay", "to": "data subjects", "ref": "GDPR Art 34", "condition": "if likely to result in a high risk"},
            ]
        if ev.get("personal_data_affected") is None and p.get("personal_data"):
            questions.append("GDPR: was personal data affected? If yes, the 72-hour Art 33 clock runs in parallel")
        if not clocks:
            questions.append("event given, but no clock started: say whether services were impacted (service_impact), your own product was the vector (own_product_exploited) or personal data was affected")
    return {"verdict": "OPEN_QUESTIONS" if questions else "ROUTED", "regimes": regimes, "clocks": clocks, "questions": questions,
            "skills": [s for s, r in (("nis2-readiness", "NIS2"), ("dora-readiness", "DORA"), ("cra-readiness", "CRA"), ("gdpr-dsgvo-expert", "GDPR"))
                       if any(x["regime"] == r for x in regimes)]}


SAMPLE = {
    "name": "Nordbank AG (credit institution that also makes its own POS terminal)",
    "sector": "banking", "employees": 320, "turnover_eur_m": 95, "balance_eur_m": 140,
    "special": [], "dora_type": "credit-institution", "product_manufacturer": True, "personal_data": True,
    "event": {"aware_at": "2026-11-16T23:40:00+01:00", "service_impact": True, "own_product_exploited": True,
              "personal_data_affected": True, "clients_financial_interest": True},
}


def render(out, name):
    lines = [f"EU cyber regime routing: {out['verdict']}" + (f"  ({name})" if name else ""), ""]
    if not out["regimes"]:
        lines.append("  no NIS2, DORA, CRA or GDPR ground found from the profile")
    for r in out["regimes"]:
        lines.append(f"  {r['regime']:<5} {r['law']}: {r['note']}")
    if out["clocks"]:
        lines += ["", "Clocks started by the event (run them in parallel):"]
        for c in out["clocks"]:
            cond = f"  [{c['condition']}]" if c["condition"] else ""
            lines.append(f"  {c['regime']:<5} {c['report']:<22} due {c['due']}  -> {c['to']}  ({c['ref']}){cond}")
    for q in out["questions"]:
        lines.append(f"  OPEN  {q}")
    if out["skills"]:
        lines += ["", "Next: " + ", ".join(out["skills"])]
    return "\n".join(lines)


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__.split("\n\n")[0],
                                epilog="Exit codes: 0 routed, 2 open questions, 3 invalid input.")
    p.add_argument("--profile", dest="input_path", help="JSON profile (see --sample --json for the shape)")
    p.add_argument("--sector", help="NIS2 sector key or 'none'")
    p.add_argument("--employees", type=float)
    p.add_argument("--turnover-eur-m", type=float)
    p.add_argument("--balance-eur-m", type=float)
    p.add_argument("--special", default="", help="semicolon list of NIS2 special flags (qtsp;dns;critical-entity...)")
    p.add_argument("--dora-type", help=f"DORA entity type: {', '.join(DORA_TYPES)}")
    p.add_argument("--product-manufacturer", action="store_true", help="places products with digital elements on the EU market")
    p.add_argument("--personal-data", action="store_true", help="processes personal data")
    p.add_argument("--event-aware-at", help="awareness time of a live event, ISO 8601 with offset")
    p.add_argument("--service-impact", action="store_true", help="event disrupted or threatened your services")
    p.add_argument("--own-product-exploited", action="store_true", help="a vulnerability in your own product was exploited or the product's security was hit")
    p.add_argument("--personal-data-affected", choices=["yes", "no"], help="event affected personal data")
    p.add_argument("--sample", action="store_true", help="route a built-in example")
    p.add_argument("--output", choices=["text", "json"], default="text")
    p.add_argument("--json", action="store_true", help="shorthand for --output json")
    a = p.parse_args(argv)
    if a.json:
        a.output = "json"
    try:
        if a.sample:
            prof = SAMPLE
        elif a.input_path:
            with open(a.input_path, encoding="utf-8") as fh:
                prof = json.load(fh)
        elif a.sector or a.dora_type or a.product_manufacturer or a.personal_data:
            prof = {"sector": a.sector or "none", "employees": a.employees, "turnover_eur_m": a.turnover_eur_m,
                    "balance_eur_m": a.balance_eur_m, "special": [s.strip() for s in a.special.split(";") if s.strip()],
                    "dora_type": a.dora_type, "product_manufacturer": a.product_manufacturer, "personal_data": a.personal_data}
            if a.event_aware_at or a.service_impact or a.own_product_exploited or a.personal_data_affected:
                prof["event"] = {"aware_at": a.event_aware_at, "service_impact": a.service_impact,
                                 "own_product_exploited": a.own_product_exploited,
                                 "personal_data_affected": None if a.personal_data_affected is None else a.personal_data_affected == "yes"}
        else:
            p.print_usage(sys.stderr)
            print("error: give --profile, profile flags or --sample", file=sys.stderr)
            return 3
        out = route(prof)
    except (OSError, ValueError, json.JSONDecodeError) as e:
        if a.output == "json":
            print(json.dumps({"verdict": "INVALID_INPUT", "errors": [str(e)]}, indent=2))
        else:
            print(f"error: {e}", file=sys.stderr)
        return 3
    print(json.dumps({"profile": prof, **out}, indent=2) if a.output == "json" else render(out, prof.get("name")))
    return 2 if out["questions"] else 0


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/nis2_incident_clock.py (inlined — save as nis2_incident_clock.py to run)

```python
#!/usr/bin/env python3
"""Decide whether a NIS2 incident is significant and run the Article 23 reporting clock.

Essential and important entities notify their CSIRT or competent authority of
every significant incident (Directive (EU) 2022/2555 Art 23). The clock runs
from the moment the entity becomes aware of the significant incident. This
script reads an incident log and says, per incident, whether it is
significant, which report is due when, which is late, and what each report
must contain. It never decides "not significant" on missing data.

Significance
  general test (Art 23(3)): severe operational disruption of services or financial loss for the
    entity, or considerable material or non-material damage to other persons (actual or capable of)
  digital infrastructure and digital providers (Implementing Regulation (EU) 2024/2690 Art 3, applies to
    DNS, TLD, cloud, data centre, CDN, MSP, MSSP, marketplaces, search engines, social networks,
    trust services): any of
      direct financial loss > EUR 500 000 or 5% of last year's turnover, whichever is lower   Art 3(1)(a)
      exfiltration of trade secrets (caused or capable of)                                    Art 3(1)(b)
      death of a natural person (caused or capable of)                                        Art 3(1)(c)
      considerable damage to a natural person's health (caused or capable of)                 Art 3(1)(d)
      successful, suspected malicious, unauthorised access capable of severe disruption       Art 3(1)(e)
      recurring: same apparent root cause at least twice in six months, jointly meeting (a)   Art 3(1)(f), Art 4
        (the script cannot aggregate: answer yes only after checking the joint financial-loss test yourself)
      a service-specific threshold of Arts 5-14 (column sector_threshold_met)                 Art 3(1)(g)
  Scheduled maintenance and planned interruptions are not significant (Art 3(2)).

Deadlines (Art 23(4))
  early warning      24 h after awareness; say whether unlawful/malicious acts are suspected and
                     whether cross-border impact is possible                                 (a)
  notification       72 h after awareness (24 h for trust service providers on trust-service
                     incidents); update, initial severity and impact assessment, IoCs        (b), 2nd subpara
  intermediate       only on request of the CSIRT or authority                              (c)
  final report       one month after the notification: description, severity, impact, root
                     cause, mitigation, cross-border impact                                  (d)
  progress report    if handling is still ongoing when the final report is due; the final
                     report then follows within one month after handling ends               (e)
  recipients         notify service recipients without undue delay where the incident is
                     likely to adversely affect their services (Art 23(1)); communicate
                     protective measures for significant cyber threats (Art 23(2))

Incident CSV columns (timestamps ISO 8601 with offset):
  id, entity, category (essential|important), digital_provider (yes|no), trust_service (yes|no),
  detected_at, aware_at, significant (yes|no|blank to compute), severe_disruption, damage_to_others,
  financial_loss_eur, annual_turnover_eur, trade_secret_exfiltration, death, health_damage,
  malicious_access_severe, recurring, sector_threshold_met, scheduled_maintenance,
  early_warning_at, notification_at, final_report_at, progress_report_at, handling_concluded_at,
  recipients_informed_at, malicious_suspected (yes|no|unknown), cross_border (yes|no|unknown),
  severity_impact, root_cause, mitigation

Deterministic, stdlib only, no network; submits nothing. National transpositions can add detail
(Germany: BSIG section 32, report via the BSI portal).

Exit codes:
    0  every due report sent on time, nothing open
    2  reports pending or findings below BLOCKER
    3  invalid input
    4  overdue report, awareness not recorded, or significance undetermined after 24 h
"""

import argparse
import calendar
import csv
import datetime as dt
import io
import json
import sys

UTC = dt.timezone.utc
H24, H72 = dt.timedelta(hours=24), dt.timedelta(hours=72)
YES = {"yes", "y", "true", "1"}
NO = {"no", "n", "false", "0"}
SEVERITY_ORDER = ["BLOCKER", "HIGH", "MEDIUM", "INFO"]
REQUIRED = {
    "early_warning": [("malicious_suspected", "whether unlawful or malicious acts are suspected (Art 23(4)(a))"),
                      ("cross_border", "whether a cross-border impact is possible (Art 23(4)(a))")],
    "notification": [("severity_impact", "initial assessment of severity and impact, IoCs where available (Art 23(4)(b))")],
    "final_report": [("severity_impact", "detailed description, severity and impact (Art 23(4)(d)(i))"),
                     ("root_cause", "type of threat or root cause (Art 23(4)(d)(ii))"),
                     ("mitigation", "applied and ongoing mitigation measures (Art 23(4)(d)(iii))")],
}

SAMPLE = """id,entity,category,digital_provider,trust_service,detected_at,aware_at,significant,severe_disruption,damage_to_others,financial_loss_eur,annual_turnover_eur,trade_secret_exfiltration,death,health_damage,malicious_access_severe,recurring,sector_threshold_met,scheduled_maintenance,early_warning_at,notification_at,final_report_at,progress_report_at,handling_concluded_at,recipients_informed_at,malicious_suspected,cross_border,severity_impact,root_cause,mitigation
INC-41,CloudNest SaaS GmbH,important,yes,no,2026-11-14T02:10:00+01:00,2026-11-14T07:30:00+01:00,,,,40000,14000000,no,no,no,yes,no,no,no,2026-11-14T18:00:00+01:00,,,,,,yes,unknown,,,
INC-42,Stadtwerke Nord GmbH,essential,no,no,2026-11-16T21:00:00+01:00,2026-11-16T23:15:00+01:00,,yes,,,,,,,,,,,,,,,,,,,,,
INC-43,OrthoParts Manufacturing,important,no,no,2026-11-15T09:00:00+01:00,,,,,,,,,,,,,,,,,,,,,,,,
INC-44,TrustSign QTSP,essential,yes,yes,2026-10-01T10:00:00+02:00,2026-10-01T12:00:00+02:00,yes,,,,,,,,,,,,2026-10-01T20:00:00+02:00,2026-10-02T09:00:00+02:00,2026-10-30T16:00:00+01:00,,2026-10-05T12:00:00+02:00,2026-10-01T15:00:00+02:00,no,no,certificate issuance halted 3 h,HSM firmware fault,firmware rollback; vendor fix
INC-45,CloudNest SaaS GmbH,important,yes,no,2026-11-12T08:00:00+01:00,2026-11-12T09:00:00+01:00,,,,,,,,,,,,yes,,,,,,,,,,,
"""

RULES_VERIFIED = "2026-11-17"  # bump after re-checking the cited articles


def norm(v):
    return (v or "").strip()


def flag(row, col):
    v = norm(row.get(col)).lower()
    if not v:
        return None
    if v in YES:
        return True
    if v in NO:
        return False
    raise ValueError(f"{col}: '{row.get(col)}' is not yes/no (leave it blank if not assessed)")


def parse_ts(v, field):
    v = norm(v)
    if not v:
        return None
    try:
        t = dt.datetime.fromisoformat(v.replace("Z", "+00:00"))
    except ValueError:
        raise ValueError(f"{field}: '{v}' is not an ISO 8601 timestamp")
    if t.tzinfo is None:
        raise ValueError(f"{field}: '{v}' has no UTC offset; a 24-hour clock needs one")
    return t


def num(v, field):
    v = norm(v)
    if not v:
        return None
    try:
        return float(v)
    except ValueError:
        raise ValueError(f"{field}: '{v}' is not a number")


def add_month(t):
    y, m = (t.year + 1, 1) if t.month == 12 else (t.year, t.month + 1)
    return t.replace(year=y, month=m, day=min(t.day, calendar.monthrange(y, m)[1]))


def fmt(t):
    return t.astimezone(UTC).strftime("%Y-%m-%d %H:%M UTC") if t else "-"


def hours(d):
    return round(d.total_seconds() / 3600, 1)


def significance(row, line):
    """Return (True|False|None, reasons, basis)."""
    stated = norm(row.get("significant")).lower()
    if stated in YES:
        return True, ["stated significant"], "stated"
    if flag(row, "scheduled_maintenance"):
        return False, ["scheduled maintenance or planned interruption (2024/2690 Art 3(2))"], "2024/2690 Art 3(2)"
    reasons, unknown = [], 0
    if flag(row, "digital_provider"):
        loss = num(row.get("financial_loss_eur"), f"row {line} financial_loss_eur")
        turnover = num(row.get("annual_turnover_eur"), f"row {line} annual_turnover_eur")
        if loss is not None:
            cap = min(500000, 0.05 * turnover) if turnover else 500000
            if loss > cap:
                reasons.append(f"direct financial loss EUR {loss:,.0f} > EUR {cap:,.0f} (Art 3(1)(a))")
        else:
            unknown += 1
        for col, ref in (("trade_secret_exfiltration", "Art 3(1)(b)"), ("death", "Art 3(1)(c)"),
                         ("health_damage", "Art 3(1)(d)"), ("malicious_access_severe", "Art 3(1)(e)"),
                         ("recurring", "Art 3(1)(f), Art 4"), ("sector_threshold_met", "Art 3(1)(g), Arts 5-14")):
            f = flag(row, col)
            if f:
                reasons.append(f"{col.replace('_', ' ')} ({ref})")
            elif f is None:
                unknown += 1
        basis = "Implementing Regulation (EU) 2024/2690"
    else:
        for col, ref in (("severe_disruption", "severe operational disruption or financial loss (Art 23(3)(a))"),
                         ("damage_to_others", "considerable damage to other persons (Art 23(3)(b))")):
            f = flag(row, col)
            if f:
                reasons.append(ref)
            elif f is None:
                unknown += 1
        basis = "Directive (EU) 2022/2555 Art 23(3)"
    if reasons:
        return True, reasons, basis
    if stated in NO and unknown == 0:
        return False, ["no criterion met"], basis
    if unknown:
        return None, [f"{unknown} criteria not assessed"], basis
    return False, ["no criterion met"], basis


def evaluate(row, line, now, warn):
    iid = norm(row.get("id")) or f"row {line}"
    cat = norm(row.get("category")).lower()
    if cat not in {"essential", "important"}:
        raise ValueError(f"row {line} ({iid}): category must be essential or important (run nis2_scope_classifier.py first)")
    ts = {c: parse_ts(row.get(c), f"row {line} {c}") for c in
          ("detected_at", "aware_at", "early_warning_at", "notification_at", "final_report_at",
           "progress_report_at", "handling_concluded_at", "recipients_informed_at")}
    findings, reports = [], []

    def add(sev, code, msg, ref):
        findings.append({"severity": sev, "code": code, "message": msg, "ref": ref})

    sig, why, basis = significance(row, line)
    inc = {"id": iid, "entity": norm(row.get("entity")), "category": cat, "significant": sig,
           "significance_basis": basis, "significance_reasons": why, "clock_start": None,
           "clock_basis": None, "reports": reports, "findings": findings}

    start, cbasis = ts["aware_at"], "awareness"
    if start is None:
        if ts["detected_at"] is None:
            raise ValueError(f"row {line} ({iid}): needs aware_at or at least detected_at")
        start, cbasis = ts["detected_at"], "detection (awareness not recorded)"
    if ts["detected_at"] and ts["aware_at"] and ts["aware_at"] < ts["detected_at"]:
        raise ValueError(f"row {line} ({iid}): aware_at is before detected_at")
    for c in ("early_warning_at", "notification_at", "final_report_at", "progress_report_at",
              "handling_concluded_at", "recipients_informed_at"):
        if ts[c] and ts[c] < start:
            raise ValueError(f"row {line} ({iid}): {c} is before the clock start ({cbasis})")
    for a_, b_ in (("early_warning_at", "notification_at"), ("notification_at", "final_report_at"), ("notification_at", "progress_report_at")):
        if ts[a_] and ts[b_] and ts[b_] < ts[a_]:
            raise ValueError(f"row {line} ({iid}): {b_} is before {a_}")
    future = [c for c in ts if ts[c] and ts[c] > now]

    if sig is False:
        add("INFO", "NOT_SIGNIFICANT", f"not significant under {basis}: {'; '.join(why)}. Keep the assessment; a voluntary notification is possible (Art 30)", basis)
        return inc
    if sig is None:
        sev = "BLOCKER" if now - start > H24 else "HIGH"
        add(sev, "SIGNIFICANCE_UNDETERMINED", f"{'; '.join(why)}. The deadlines below are shown as if significant; decide now, because the 24-hour clock does not wait for the assessment", basis)
    if ts["aware_at"] is None:
        add("BLOCKER", "AWARENESS_NOT_RECORDED", "no awareness timestamp: the clock is run from detection. Record when you established, with reasonable certainty, that a significant incident occurred", "Art 23(4)")
    inc["clock_start"], inc["clock_basis"] = start.isoformat(), cbasis
    if future:
        add("MEDIUM", "FUTURE_TIMESTAMP", f"{', '.join(future)} after the evaluation time; check the log or --as-of", "data quality")

    trust = flag(row, "trust_service")
    notif_window = H24 if trust else H72
    plan = [("early_warning", start + H24, "Art 23(4)(a)"),
            ("notification", start + notif_window, "Art 23(4)(b)" + (", 2nd subpara (trust service: 24 h)" if trust else ""))]
    sent_n = ts["notification_at"]
    final_due = add_month(sent_n) if sent_n else None
    concluded = ts["handling_concluded_at"]
    if final_due and (concluded is None or concluded > final_due) and not ts["final_report_at"]:
        plan.append(("progress_report", final_due, "Art 23(4)(e)"))
        plan.append(("final_report", add_month(concluded) if concluded else None, "Art 23(4)(e)"))
    else:
        plan.append(("final_report", final_due, "Art 23(4)(d)"))

    for name, due, ref in plan:
        sent = ts.get(f"{name}_at")
        r = {"report": name, "due": due.isoformat() if due else None, "sent": sent.isoformat() if sent else None, "ref": ref}
        if sent and due and sent > due:
            r["status"] = "LATE"
            add("HIGH", "LATE", f"{name} sent {hours(sent - due)} h after the deadline; record why", ref)
        elif sent:
            r["status"] = "ON_TIME"
        elif due is None:
            r["status"] = "WAITING"
            r["waiting_for"] = "end of incident handling" if name == "final_report" and sent_n else "incident notification"
        elif now > due:
            r["status"] = "OVERDUE"
            add("BLOCKER", "OVERDUE", f"{name} was due {fmt(due)}, {hours(now - due)} h ago; send it now and say why it is late", ref)
        else:
            r["status"] = "DUE"
            r["hours_left"] = hours(due - now)
            if due - now <= warn:
                add("MEDIUM", "DUE_SOON", f"{name} due {fmt(due)} ({hours(due - now)} h left)", ref)
        if sent and name in REQUIRED:
            for col, desc in REQUIRED[name]:
                v = norm(row.get(col)).lower()
                if not v:
                    add("HIGH", "MISSING_CONTENT", f"{name}: no record of {desc}", ref)
        reports.append(r)

    if ts["recipients_informed_at"] is None:
        add("MEDIUM", "RECIPIENTS_NOT_INFORMED", "no record that service recipients likely to be adversely affected were told; decide and record it", "Art 23(1)")
    return inc


def run(text, now, warn):
    rows = list(csv.DictReader(io.StringIO(text)))
    if not rows:
        raise ValueError("incident log has no rows")
    incs = [evaluate(r, i + 2, now, warn) for i, r in enumerate(rows)]
    counts = {s: 0 for s in SEVERITY_ORDER}
    pending = 0
    for x in incs:
        for f in x["findings"]:
            counts[f["severity"]] += 1
        pending += sum(1 for r in x["reports"] if r["status"] in {"DUE", "WAITING"})
    verdict = "OVERDUE" if counts["BLOCKER"] else "OPEN" if pending or counts["HIGH"] or counts["MEDIUM"] else "ON_TIME"
    return {"verdict": verdict, "as_of": now.isoformat(),
            "summary": {"incidents": len(incs), "significant": sum(1 for x in incs if x["significant"]),
                        "undetermined": sum(1 for x in incs if x["significant"] is None),
                        "pending_reports": pending, "findings": counts},
            "incidents": incs}


def render(out):
    lines = [f"NIS2 Article 23 clock: {out['verdict']}  (as of {fmt(dt.datetime.fromisoformat(out['as_of']))})", ""]
    for x in out["incidents"]:
        s = {True: "significant", False: "not significant", None: "UNDETERMINED"}[x["significant"]]
        lines.append(f"- {x['id']} {x['entity']} [{x['category']}]: {s} ({x['significance_basis']}: {'; '.join(x['significance_reasons'])})")
        if x["clock_start"]:
            lines.append(f"    clock from {x['clock_basis']}: {fmt(dt.datetime.fromisoformat(x['clock_start']))}")
        for r in x["reports"]:
            due = fmt(dt.datetime.fromisoformat(r["due"])) if r["due"] else f"after {r.get('waiting_for', '?')}"
            extra = f", {r['hours_left']} h left" if "hours_left" in r else ""
            lines.append(f"    {r['report']:<15} {r['status']:<8} due {due}{extra}  [{r['ref']}]")
        for f in sorted(x["findings"], key=lambda f: SEVERITY_ORDER.index(f["severity"])):
            lines.append(f"    {f['severity']:<7} {f['code']}: {f['message']} [{f['ref']}]")
    s = out["summary"]
    lines += ["", f"{s['incidents']} incidents, {s['significant']} significant, {s['undetermined']} undetermined, "
              f"{s['pending_reports']} reports pending. Findings: " + ", ".join(f"{k} {v}" for k, v in s["findings"].items()),
              "Send to the CSIRT or competent authority of the supervising Member State; intermediate reports only on request (Art 23(4)(c))."]
    lines += ["", f"Rules last verified {RULES_VERIFIED}. Not legal advice: confirm with counsel or the competent authority."]
    return "\n".join(lines)


EXIT = {"ON_TIME": 0, "OPEN": 2, "OVERDUE": 4}


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__.split("\n\n")[0],
                                epilog="Exit codes: 0 on time, 2 open (includes a report sent late: LATE is recorded, not blocking), 3 invalid input (also a report timestamp before the clock start), 4 overdue, awareness not recorded, or significance undetermined after 24 h.")
    p.add_argument("--incidents", help="incident log CSV (columns in the module docstring)")
    p.add_argument("--as-of", help="evaluation time, ISO 8601 with offset (default: now)")
    p.add_argument("--warn-hours", type=float, default=12, help="flag reports due within this many hours (default 12)")
    p.add_argument("--sample", action="store_true", help="run on a built-in example log")
    p.add_argument("--output", choices=["text", "json"], default="text")
    p.add_argument("--json", action="store_true", help="shorthand for --output json")
    a = p.parse_args(argv)
    if a.json:
        a.output = "json"
    try:
        if a.sample:
            text, now = SAMPLE, dt.datetime(2026, 11, 17, 8, 0, tzinfo=UTC)
        else:
            if not a.incidents:
                p.print_usage(sys.stderr)
                print("error: give --incidents or --sample", file=sys.stderr)
                return 3
            with open(a.incidents, newline="", encoding="utf-8-sig") as fh:
                text = fh.read()
            now = parse_ts(a.as_of, "--as-of") or dt.datetime.now(UTC)
        if a.warn_hours < 0:
            raise ValueError("--warn-hours must not be negative")
        out = run(text, now, dt.timedelta(hours=a.warn_hours))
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

## scripts/nis2_scope_classifier.py (inlined — save as nis2_scope_classifier.py to run)

```python
#!/usr/bin/env python3
"""Classify entities under NIS2 (Directive (EU) 2022/2555): out of scope, important or essential.

NIS2 applies to medium-sized and large entities in the sectors of Annex I and
Annex II (Art 2(1)), plus a list of entities caught regardless of size (Art
2(2)-(4)). Which category an entity lands in decides how it is supervised
(ex ante for essential, ex post for important, Arts 32-33) and the fine ceiling
(Art 34(4)-(5)). This script reads an entity list and returns, per entity, the
category, the article that put it there, where it is supervised, and what to
do next. It never guesses a size: an entity with no headcount and no financials
is blocked, not called small.

Size test (Commission Recommendation 2003/361/EC, Annex Art 2, as NIS2 Art 2(1) refers to it)
  small or micro      fewer than 50 staff AND (turnover <= EUR 10m OR balance sheet <= EUR 10m)
  medium              not small, and fewer than 250 staff AND (turnover <= EUR 50m OR balance sheet <= EUR 43m)
  large               250+ staff OR (turnover > EUR 50m AND balance sheet > EUR 43m)
  Partner and linked enterprises count (Annex Art 6); fill the columns with group-adjusted data.

Categories
  ESSENTIAL   Art 3(1): large Annex I entity; qualified trust service provider, TLD registry or DNS
              provider of any size; medium-sized public e-communications provider; central public
              administration; CER critical entity; entity a Member State designates as essential
  IMPORTANT   Art 3(2): every other in-scope Annex I or II entity
  LIMITED     domain name registration services: Art 2(4) brings them in only for Arts 3(3) and 28
  OUT         small or micro entity with no size-independent ground
  MS_OPTION   regional public administration, education: in scope only if the Member State says so (Art 2(2)(f)(ii), 2(5))

DORA overlap (Art 4, recital 28; Regulation (EU) 2022/2554 Art 1(2)): for financial entities under
DORA, DORA replaces the NIS2 risk-management (Art 21) and reporting (Art 23) duties. The entity can
still be on the national NIS2 list. Flagged as DORA_LEX_SPECIALIS.

Entity CSV columns
  name, sector (key; --list-sectors), employees, turnover_eur_m, balance_eur_m,
  special (semicolon list; --list-special), member_states (space separated), main_establishment,
  dora_entity (yes|no)

Deterministic, stdlib only, no network. Not legal advice: national transposition decides the
details (for Germany, BSIG as amended by NIS2UmsuCG, in force 6 December 2025).

Exit codes:
    0  every entity classified, no findings
    2  classified with findings to act on
    3  invalid input
    4  an entity cannot be classified (unknown sector or no size data)
"""

import argparse
import csv
import io
import json
import sys

ANNEX_I = {
    "energy-electricity": "Energy: electricity", "energy-district-heating": "Energy: district heating and cooling",
    "energy-oil": "Energy: oil", "energy-gas": "Energy: gas", "energy-hydrogen": "Energy: hydrogen",
    "transport-air": "Transport: air", "transport-rail": "Transport: rail", "transport-water": "Transport: water",
    "transport-road": "Transport: road", "banking": "Banking (credit institutions)",
    "financial-market-infrastructure": "Financial market infrastructures (trading venues, CCPs)",
    "health": "Health (healthcare providers, EU reference labs, medicinal-product R&D and manufacture, critical medical devices in a public health emergency)",
    "drinking-water": "Drinking water", "waste-water": "Waste water",
    "digital-infrastructure": "Digital infrastructure (IXPs, DNS, TLD registries, cloud, data centres, CDNs, trust services, public e-communications)",
    "ict-service-management": "ICT service management B2B (managed service and managed security service providers)",
    "public-administration": "Public administration", "space": "Space",
}
ANNEX_II = {
    "postal-courier": "Postal and courier services", "waste-management": "Waste management",
    "chemicals": "Manufacture, production and distribution of chemicals",
    "food": "Production, processing and distribution of food",
    "manufacturing-medical-devices": "Manufacturing: medical devices and in vitro diagnostic medical devices",
    "manufacturing-electronics": "Manufacturing: computer, electronic and optical products",
    "manufacturing-electrical": "Manufacturing: electrical equipment",
    "manufacturing-machinery": "Manufacturing: machinery and equipment n.e.c.",
    "manufacturing-motor-vehicles": "Manufacturing: motor vehicles, trailers and semi-trailers",
    "manufacturing-other-transport": "Manufacturing: other transport equipment",
    "digital-providers": "Digital providers (online marketplaces, search engines, social networking platforms)",
    "research": "Research organisations",
}
NONE_SECTOR = {"none": "No Annex I or II sector"}

SPECIAL = {
    "public-ecomms": ("provider of public electronic communications networks or publicly available services", "Art 2(2)(a)"),
    "qtsp": ("qualified trust service provider", "Art 2(2)(a)"),
    "tsp": ("non-qualified trust service provider", "Art 2(2)(a)"),
    "tld-registry": ("top-level domain name registry", "Art 2(2)(a)"),
    "dns": ("DNS service provider (root name server operators excluded)", "Art 2(2)(a), Art 6(20)"),
    "domain-registrar": ("domain name registration services", "Art 2(4)"),
    "sole-provider": ("sole provider in a Member State of a service essential to societal or economic activities", "Art 2(2)(b)"),
    "disruption-impact": ("disruption could significantly affect public safety, security or health, or induce significant systemic risk", "Art 2(2)(c)-(d)"),
    "critical-importance": ("critical because of specific importance at national or regional level", "Art 2(2)(e)"),
    "critical-entity": ("identified as critical entity under Directive (EU) 2022/2557 (CER)", "Art 2(3), Art 3(1)(f)"),
    "public-admin-central": ("public administration entity of central government", "Art 2(2)(f)(i), Art 3(1)(d)"),
    "public-admin-regional": ("public administration entity at regional level", "Art 2(2)(f)(ii)"),
    "education": ("education institution carrying out critical research activities", "Art 2(5)(b)"),
    "designated-essential": ("designated essential by the Member State", "Art 3(1)(e)"),
    "ose-nis1": ("identified as operator of essential services under NIS1 before 16 January 2023", "Art 3(1)(g)"),
}
# Art 26(1)(b): these are supervised in the Member State of their main establishment.
MAIN_ESTABLISHMENT_SECTORS = {"digital-infrastructure", "ict-service-management", "digital-providers"}
YES = {"yes", "y", "true", "1"}
SEVERITY_ORDER = ["BLOCKER", "HIGH", "MEDIUM", "INFO"]

SAMPLE = """name,sector,employees,turnover_eur_m,balance_eur_m,special,member_states,main_establishment,dora_entity
Stadtwerke Nord GmbH,energy-electricity,420,180,210,critical-entity,DE,DE,no
CloudNest SaaS GmbH,digital-infrastructure,85,14,11,,DE AT FR,DE,no
OrthoParts Manufacturing,manufacturing-medical-devices,130,28,19,,DE,DE,no
TrustSign QTSP,digital-infrastructure,12,2,1,qtsp,DE NL,DE,no
Regionalbank Mitte AG,banking,900,310,4200,,DE,DE,yes
Kleine Praxis Software,health,18,3,2,,DE,DE,no
FreshFood Logistik,food,,,,,DE,DE,no
"""


def norm(v):
    return (v or "").strip()


def num(v, field, line):
    v = norm(v)
    if not v:
        return None
    try:
        x = float(v)
    except ValueError:
        raise ValueError(f"row {line} {field}: '{v}' is not a number")
    if x < 0:
        raise ValueError(f"row {line} {field}: must not be negative")
    return x


def size_class(staff, turnover, balance):
    """Return micro/small, medium, large or None if undeterminable."""
    if staff is None and (turnover is None or balance is None):
        return None, "no headcount and incomplete financials"
    if staff is not None and staff >= 250:
        return "large", "250 or more staff"
    if turnover is not None and balance is not None and turnover > 50 and balance > 43:
        return "large", "turnover > EUR 50m and balance sheet > EUR 43m"
    if staff is not None and staff >= 50:
        return "medium", "50-249 staff"
    if turnover is not None and balance is not None and turnover > 10 and balance > 10:
        return "medium", "turnover and balance sheet both > EUR 10m"
    if staff is None:
        return "small", "financials at or under the small ceilings (headcount not given: confirm it is under 50)"
    return "small", "under 50 staff and turnover or balance sheet at or under EUR 10m"


def classify(row, line):
    name = norm(row.get("name")) or f"row {line}"
    sector = norm(row.get("sector")).lower() or "none"
    specials = [s.strip().lower() for s in norm(row.get("special")).replace(",", ";").split(";") if s.strip()]
    findings = []

    def add(sev, code, msg, ref):
        findings.append({"severity": sev, "code": code, "message": msg, "ref": ref})

    out = {"name": name, "sector": sector, "annex": None, "size": None, "category": None,
           "basis": [], "supervision": None, "member_states": norm(row.get("member_states")).split(),
           "main_establishment": norm(row.get("main_establishment")), "findings": findings}
    if sector in ANNEX_I:
        out["annex"] = "I"
    elif sector in ANNEX_II:
        out["annex"] = "II"
    elif sector != "none":
        add("BLOCKER", "UNKNOWN_SECTOR", f"sector '{sector}' is not a key from --list-sectors; map it to an Annex I/II sector or 'none'", "Annex I, Annex II")
        out["category"] = "UNCLASSIFIED"
        return out
    for s in specials:
        if s not in SPECIAL:
            add("BLOCKER", "UNKNOWN_SPECIAL", f"special flag '{s}' is not a key from --list-special", "Art 2")
    if any(f["code"] == "UNKNOWN_SPECIAL" for f in findings):
        out["category"] = "UNCLASSIFIED"
        return out

    staff = num(row.get("employees"), "employees", line)
    turnover = num(row.get("turnover_eur_m"), "turnover_eur_m", line)
    balance = num(row.get("balance_eur_m"), "balance_eur_m", line)
    size, why = size_class(staff, turnover, balance)
    out["size"] = size

    size_independent = [s for s in specials if s not in {"domain-registrar", "public-admin-regional", "education", "ose-nis1"}]
    if size is None and not size_independent:
        add("BLOCKER", "SIZE_UNKNOWN", f"{why}: the size cap decides scope, so it cannot be skipped. Give headcount (FTE/AWU) and turnover and balance sheet, including partner and linked enterprises", "Art 2(1); Rec 2003/361/EC Annex Arts 2-6")
        out["category"] = "UNCLASSIFIED"
        return out
    out["basis"].append(f"size: {size or 'unknown'} ({why})")

    def basis(key):
        out["basis"].append(f"{SPECIAL[key][0]} ({SPECIAL[key][1]})")

    essential, important = [], []
    if "critical-entity" in specials:
        essential.append("Art 3(1)(f)"); basis("critical-entity")
    if "public-admin-central" in specials:
        essential.append("Art 3(1)(d)"); basis("public-admin-central")
    for k in ("qtsp", "tld-registry", "dns"):
        if k in specials:
            essential.append("Art 3(1)(b)"); basis(k)
    if "designated-essential" in specials:
        essential.append("Art 3(1)(e)"); basis("designated-essential")
    if "public-ecomms" in specials:
        basis("public-ecomms")
        if size == "large":
            essential.append("Art 3(1)(a)")
        elif size == "medium":
            essential.append("Art 3(1)(c)")
        else:
            important.append("Art 2(2)(a), Art 3(2)")
    if "tsp" in specials:
        basis("tsp")
        (essential if size == "large" else important).append("Art 3(1)(a)" if size == "large" else "Art 2(2)(a), Art 3(2)")
    for k in ("sole-provider", "disruption-impact", "critical-importance"):
        if k in specials:
            basis(k); important.append(f"{SPECIAL[k][1]}, Art 3(2) (or Art 3(1)(e) if the Member State designates it essential)")
    if out["annex"] and size in {"medium", "large"}:
        if out["annex"] == "I" and size == "large":
            essential.append("Art 3(1)(a)")
        else:
            important.append("Art 2(1), Art 3(2)")
    if "ose-nis1" in specials:
        basis("ose-nis1")
        add("MEDIUM", "OSE_NIS1", "former NIS1 operator of essential services: essential only if the Member State used the Art 3(1)(g) option; check national law", "Art 3(1)(g)")

    if essential:
        out["category"], out["basis"] = "ESSENTIAL", out["basis"] + [f"category: {', '.join(dict.fromkeys(essential))}"]
    elif important:
        out["category"], out["basis"] = "IMPORTANT", out["basis"] + [f"category: {', '.join(dict.fromkeys(important))}"]
    elif "domain-registrar" in specials:
        basis("domain-registrar")
        out["category"] = "LIMITED"
        add("MEDIUM", "REGISTRATION_DATA_ONLY", "domain name registration services: keep accurate, complete registration data, publish it and answer access requests within 72 hours; the rest of NIS2 does not apply on this ground", "Art 2(4), Art 28")
    elif "public-admin-regional" in specials or "education" in specials:
        for k in ("public-admin-regional", "education"):
            if k in specials:
                basis(k)
        out["category"] = "MS_OPTION"
        add("MEDIUM", "MEMBER_STATE_OPTION", "in scope only where the Member State's transposition includes it; read the national act", "Art 2(2)(f)(ii), Art 2(5)")
    else:
        out["category"] = "OUT"
        if out["annex"]:
            add("INFO", "BELOW_SIZE_CAP", f"Annex {out['annex']} sector but {size}: out unless a Member State designates it under Art 2(2)(b)-(e). Re-check when headcount or financials grow, and check whether customers in scope pass Art 21(2)(d) supply-chain clauses down to you", "Art 2(1), Art 2(2)")

    if norm(row.get("dora_entity")).lower() in YES and out["category"] in {"ESSENTIAL", "IMPORTANT"}:
        add("HIGH", "DORA_LEX_SPECIALIS", "DORA financial entity: DORA's ICT risk management and major-incident reporting replace NIS2 Arts 21 and 23. Run dora-readiness; the national NIS2 list and registration may still apply", "NIS2 Art 4, recital 28; DORA Art 1(2)")

    if out["category"] in {"ESSENTIAL", "IMPORTANT"}:
        ms = out["member_states"]
        if sector in MAIN_ESTABLISHMENT_SECTORS:
            main = out["main_establishment"]
            out["supervision"] = f"Member State of main establishment: {main or '?'} (Art 26(1)(b))"
            if not main:
                add("HIGH", "MAIN_ESTABLISHMENT_MISSING", "this sector is supervised where the main establishment is; record where cybersecurity risk-management decisions are taken", "Art 26(1)(b), 26(2)")
        elif "public-ecomms" in specials:
            out["supervision"] = f"each Member State where services are provided: {' '.join(ms) or '?'} (Art 26(1)(a))"
        else:
            out["supervision"] = f"each Member State where established: {' '.join(ms) or '?'} (Art 26(1))"
        out["regime"] = ("ex ante supervision (audits, on-site inspections, security scans), fines up to at least EUR 10m or 2% of worldwide turnover"
                         if out["category"] == "ESSENTIAL" else
                         "ex post supervision (after evidence of non-compliance), fines up to at least EUR 7m or 1.4% of worldwide turnover")
        out["regime_ref"] = "Arts 32, 34(4)" if out["category"] == "ESSENTIAL" else "Arts 33, 34(5)"
        add("HIGH", "REGISTER", "submit name, address, contacts, sector and Member States to the national authority and report changes within two weeks" +
            ("; digital infrastructure and digital providers also give IP ranges and main establishment for the ENISA registry (Art 27)" if sector in MAIN_ESTABLISHMENT_SECTORS else "") +
            ("; Germany: register with the BSI within three months of becoming an entity (BSIG section 33)" if "DE" in ms else ""),
            "Art 3(4), Art 27")
        add("INFO", "MANAGEMENT_ACCOUNTABLE", "management body approves the Art 21 measures, oversees them, can be held liable and must take training", "Art 20")
    return out


def run(text):
    rows = list(csv.DictReader(io.StringIO(text)))
    if not rows:
        raise ValueError("entity list has no rows")
    missing = {"name", "sector"} - set(rows[0].keys())
    if missing:
        raise ValueError(f"missing columns: {', '.join(sorted(missing))}")
    ents = [classify(r, i + 2) for i, r in enumerate(rows)]
    counts = {s: 0 for s in SEVERITY_ORDER}
    for e in ents:
        for f in e["findings"]:
            counts[f["severity"]] += 1
    cats = {}
    for e in ents:
        cats[e["category"]] = cats.get(e["category"], 0) + 1
    verdict = "BLOCKED" if counts["BLOCKER"] else "FINDINGS" if counts["HIGH"] or counts["MEDIUM"] else "CLEAR"
    return {"verdict": verdict, "summary": {"entities": len(ents), "categories": cats, "findings": counts}, "entities": ents}


def render(out):
    lines = [f"NIS2 scope: {out['verdict']}", ""]
    for e in out["entities"]:
        annex = f"Annex {e['annex']}" if e["annex"] else "no annex sector"
        lines.append(f"- {e['name']}: {e['category']}  [{e['sector']}, {annex}, size {e['size'] or '?'}]")
        for b in e["basis"]:
            lines.append(f"    {b}")
        if e.get("supervision"):
            lines.append(f"    supervised: {e['supervision']}")
            lines.append(f"    regime: {e['regime']} [{e['regime_ref']}]")
        for f in sorted(e["findings"], key=lambda f: SEVERITY_ORDER.index(f["severity"])):
            lines.append(f"    {f['severity']:<7} {f['code']}: {f['message']} [{f['ref']}]")
    s = out["summary"]
    lines += ["", f"{s['entities']} entities: " + ", ".join(f"{k} {v}" for k, v in s["categories"].items()),
              "Findings: " + ", ".join(f"{k} {v}" for k, v in s["findings"].items()),
              "Next: art21_gap_check.py for each in-scope entity; nis2_incident_clock.py when an incident is live."]
    return "\n".join(lines)


EXIT = {"CLEAR": 0, "FINDINGS": 2, "BLOCKED": 4}


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__.split("\n\n")[0],
                                epilog="Exit codes: 0 clear, 2 findings, 3 invalid input, 4 cannot classify.")
    p.add_argument("--entities", help="entity CSV (columns in the module docstring)")
    p.add_argument("--list-sectors", action="store_true", help="print the Annex I/II sector keys")
    p.add_argument("--list-special", action="store_true", help="print the size-independent and other special flags")
    p.add_argument("--sample", action="store_true", help="run on a built-in example list")
    p.add_argument("--output", choices=["text", "json"], default="text")
    p.add_argument("--json", action="store_true", help="shorthand for --output json")
    a = p.parse_args(argv)
    if a.json:
        a.output = "json"
    if a.list_sectors:
        for title, d in (("Annex I (high criticality)", ANNEX_I), ("Annex II (other critical)", ANNEX_II), ("", NONE_SECTOR)):
            if title:
                print(title)
            for k, v in d.items():
                print(f"  {k:<32} {v}")
        return 0
    if a.list_special:
        for k, (v, ref) in SPECIAL.items():
            print(f"  {k:<22} {v} [{ref}]")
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
