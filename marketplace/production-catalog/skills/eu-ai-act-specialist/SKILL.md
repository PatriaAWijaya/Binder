---
name: "eu-ai-act-specialist"
description: "Use for EU AI Act (Regulation 2024/1689) compliance work: classifying an AI system's risk tier, planning the Art. 43 conformity route and Annex IV file, or listing obligations by role. Runs ai_system_risk_classifier.py, conformity_assessment_planner.py and ai_act_obligation_tracker.py, citing Articles."
license: MIT
metadata:
  version: 1.0.0
  author: Alireza Rezvani
  category: ra-qm-team
  domain: eu-ai-act-compliance
  updated: 2026-05-13
  python-tools: ai_system_risk_classifier.py, conformity_assessment_planner.py, ai_act_obligation_tracker.py
  frameworks: eu-ai-act, gdpr-overlap, iso-42001-mapping, nist-ai-rmf-mapping
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `references/cross_framework_mapping_ai_act.md`
- `references/eu_ai_act_titles.md`
- `references/gpai_obligations.md`
- `references/high_risk_systems_annex_iii.md`
- `scripts/ai_act_obligation_tracker.py`
- `scripts/ai_system_risk_classifier.py`
- `scripts/conformity_assessment_planner.py`

Save the scripts together in one folder before running them.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.

- None. Every file in the upstream skill directory other than SKILL.md is inlined above.

References to other skills (paths starting with `../` or naming another skill) are left as written; they resolve to that skill's own staged file in the catalog.


# EU AI Act Compliance Specialist

Article-cited operational skill for Regulation (EU) 2024/1689. **Three decisions, no executive AI strategy:**

1. **What tier is this AI system?** — prohibited (Article 5) / high-risk (Article 6 + Annex III) / limited-risk transparency (Article 50) / minimal-risk
2. **For high-risk systems, what's the conformity assessment route + documentation pack?** — Article 43 Module A vs Module H + Annex IV technical documentation
3. **Per organizational role, what are the obligations?** — provider / deployer / importer / distributor / authorized representative matrix per Article 16, 22, 25, 26

This skill is **NOT chief-ai-officer-advisor**. CAIO decides whether to ship the AI feature at all and accepts business risk. This skill operates the conformity work that turns "we'll ship it" into Article-compliant artefacts.

This skill is **NOT a legal substitute**. The Act is binding regulation. For novel cases (Is this a GPAI model? Does Article 6(2) carve-out apply? Is fine-tuning a foundation model "substantial modification"?), engage qualified outside counsel. The skill cites Articles + Annexes and uses Commission/EDPB published interpretation but does not provide binding legal opinion.

This skill is **NOT GDPR**. Many AI systems also trigger GDPR (training data, output processing). See `ra-qm-team/skills/gdpr-dsgvo-expert/` for DPIA + lawful basis work. The Acts interact (Recital 10, Article 10 for high-risk training data).

## Keywords

EU AI Act, EU AI Regulation, Regulation 2024/1689, AI Act, AI regulation Europe, high-risk AI, prohibited AI, Article 5 AI Act, Article 6 AI Act, Article 9 AI Act, Article 50 AI Act, Annex III, Annex IV, conformity assessment, CE marking AI, notified body AI, Module A, Module H, technical documentation AI, post-market monitoring AI, fundamental rights impact assessment, FRIA, GPAI, general-purpose AI model, systemic risk GPAI, AI Office, ENISA AI, EDPB AI, AI Act timeline, AI Act penalties, EU AI Act provider, EU AI Act deployer, EU AI Act importer, EU AI Act distributor, EU AI Act fines, AI literacy

## Quick Start

```bash
# Decision A: Classify an AI system per the Act
python3 the `scripts/ai_system_risk_classifier.py` section below                       # embedded 5-system sample
python3 the `scripts/ai_system_risk_classifier.py` section below path/to/systems.json

# Decision B: Conformity assessment plan for a high-risk system
python3 the `scripts/conformity_assessment_planner.py` section below                   # embedded high-risk sample
python3 the `scripts/conformity_assessment_planner.py` section below path/to/system.json

# Decision C: Obligation tracker per organizational role
python3 the `scripts/ai_act_obligation_tracker.py` section below                       # embedded sample (provider + deployer)
python3 the `scripts/ai_act_obligation_tracker.py` section below path/to/roles.json
```

## Key Questions (ask these first)

- **Does this AI system fall under Article 5 (prohibited practices)?** Social scoring, emotion recognition in workplace/education, manipulative subliminal techniques, real-time remote biometric identification in public — any of these are flat-out prohibited.
- **Does it fall under Annex III (high-risk categories)?** 8 categories: biometrics, critical infrastructure, education, employment, essential services, law enforcement, migration, justice. Triggering Annex III triggers Article 6(2) — unless the Article 6(3) carve-outs apply.
- **What organizational role does the company play?** Provider (placed on market), deployer (uses under own authority), importer (places third-country system on EU market), distributor (makes available in supply chain). Many companies are BOTH provider AND deployer simultaneously.
- **Is this a general-purpose AI model?** GPAI has its own track (Articles 51–55) with stricter rules above 10²⁵ FLOPs training compute (Article 51 systemic risk).
- **For high-risk: have we run Article 9 risk management AND Article 27 FRIA?** Article 9 is the lifecycle risk management; Article 27 is the Fundamental Rights Impact Assessment for public-sector deployers + essential services.
- **What's the conformity assessment Module per Article 43?** Module A (internal control, possible for most Annex III systems) vs Module H (full QMS + notified body). For biometrics (Annex III point 1) the provider may choose either route if it applied harmonised standards or common specifications; Module H is required only where they do not exist, were not applied or only partly applied, or a standard was published with a restriction (Article 43(1)).

## Core Responsibilities

### 1. AI System Risk Classification

**The framework:** The Act takes a risk-based approach (Recital 26). Each AI system falls into exactly one of four tiers:

| Tier | Source | Examples | Obligations |
|---|---|---|---|
| **Prohibited** | Article 5 | Social scoring; emotion recognition in workplace/education; subliminal manipulation; real-time public biometrics by law enforcement (with narrow exceptions) | Cannot be placed on market or used (penalties up to EUR 35M / 7% turnover) |
| **High-risk** | Article 6 + Annex III; Article 6(1) + Annex I | CV-screening, credit scoring, biometric categorisation, safety components of regulated products | Articles 8–17 (provider) + Article 26 (deployer); conformity assessment; CE marking |
| **Limited-risk (transparency)** | Article 50 | Chatbots, deepfakes, emotion recognition outside Article 5 contexts | Transparency disclosures to natural persons |
| **Minimal-risk** | Default | Spam filters, video-game AI, inventory forecasters | None under the Act (voluntary codes of conduct, Article 95) |

**Critical carve-outs (Article 6(3)):** an Annex III system is NOT high-risk if it (a) performs a narrow procedural task, (b) improves the result of previously completed human activity, (c) detects decision-making patterns without replacing human assessment, (d) performs a preparatory task. Caveat: profiling of natural persons is always Annex III high-risk regardless of carve-outs.

**Run** the `scripts/ai_system_risk_classifier.py` section below with system characteristics. The tool checks Article 5 prohibitions first, then Annex III categories, then Article 6(3) carve-outs, then Article 50 transparency, then minimal-risk default.

See the `references/eu_ai_act_titles.md` section below for the full Article-by-Article walkthrough.

### 2. Conformity Assessment + Annex IV Technical Documentation

**The framework (Article 43 + Annex VI/VII):** for high-risk AI systems, the provider must demonstrate conformity before placing on market. Two routes:

- **Module A — Internal control** (Annex VI): provider self-assesses against the requirements. Applies to most Annex III systems where the provider has implemented harmonised standards.
- **Module H — Full quality management system + technical documentation** (Annex VII): notified body involvement. For biometrics systems (Annex III point 1), required where harmonised standards (Article 40) or common specifications (Article 41) do not exist, were not applied or were applied only in part, or a standard was published with a restriction; where they were applied, the provider may choose Annex VI or Annex VII (Article 43(1)).

**Required artifacts per Annex IV — Technical Documentation:**

1. General description of the AI system (intended purpose, identification, version)
2. Detailed description of system elements (architecture, training data, validation procedures)
3. Information about monitoring, functioning and control
4. Description of risk management system (Article 9)
5. Description of changes after placing on market
6. List of harmonised standards applied (or alternative)
7. EU declaration of conformity (Article 47)
8. Description of the post-market monitoring system (Article 72)

**Run** the `scripts/conformity_assessment_planner.py` section below to select the Module and produce the Annex IV checklist for a given high-risk system.

See the `references/high_risk_systems_annex_iii.md` section below for which systems require which conformity route.

### 3. Per-Role Obligation Tracker

**The framework (Articles 16, 22, 23, 24, 25, 26):** the Act distinguishes provider obligations (most) from downstream-actor obligations (deployer, importer, distributor, authorized representative). A single company can play multiple roles simultaneously.

| Role | Primary Articles | Key obligations |
|---|---|---|
| **Provider** (Article 3(3)) | 8–17, 47, 49, 72 | Conformity assessment; CE marking; risk management; data governance; technical documentation; post-market monitoring; serious incident reporting (Article 73) |
| **Deployer** (Article 3(4)) | 26 | Use according to instructions; human oversight; input data quality; record-keeping (Article 19); inform workers (Article 26(7)); FRIA if public-sector/essential-services (Article 27) |
| **Importer** (Article 3(6)) | 23 | Verify conformity; affixed CE marking; technical documentation availability |
| **Distributor** (Article 3(7)) | 24 | Verify CE marking + documentation before making available |
| **Authorized representative** (Article 22) | 22 | Non-EU providers must appoint one; representative liable for provider obligations |

**Important:** under Article 25, a deployer who substantially modifies a high-risk AI system, or places it on the market under their own name, becomes a **provider** and inherits provider obligations.

**Run** the `scripts/ai_act_obligation_tracker.py` section below with the roles JSON to produce a deadline-sorted obligation matrix.

See the `references/gpai_obligations.md` section below for the separate GPAI Articles 51–55 track.

## Workflows

### Workflow 1: AI System Intake Review (per system, ~2 hours)
**Goal:** classify, identify obligations, scope the conformity work.

```bash
# 1. Document system characteristics: purpose, users, data, autonomy, deployment context
# 2. Run classifier
python3 the `scripts/ai_system_risk_classifier.py` section below systems.json
# 3. If high-risk: run planner
python3 the `scripts/conformity_assessment_planner.py` section below system.json
# 4. Identify org roles played (provider / deployer / both)
python3 the `scripts/ai_act_obligation_tracker.py` section below roles.json
# 5. Cross-check with GDPR DPIA (gdpr-dsgvo-expert) if personal data
# 6. Cross-check with ISO 42001 AIMS evidence (iso42001-specialist)
# 7. Output: classification memo + conformity plan + obligation list
```

### Workflow 2: Annex IV Technical Documentation Build (per high-risk system, 2–4 weeks)
**Goal:** assemble the Annex IV pack before conformity assessment.

```bash
# 1. Run conformity assessment planner to get the checklist
python3 the `scripts/conformity_assessment_planner.py` section below system.json
# 2. Assemble: system description, architecture, training data, validation, risk management
# 3. Reference ISO 42001 evidence where it satisfies Annex IV items
# 4. Reference ISO 27001 evidence for security controls
# 5. Run Article 9 risk management lifecycle
# 6. Sign EU declaration of conformity (Article 47) AFTER assessment passes
# 7. Affix CE marking (Article 48)
# 8. Register in EU database (Article 71) — high-risk Annex III systems
```

### Workflow 3: Pre-Deployment Obligation Audit (per system, before launch)
**Goal:** confirm all active obligations are in place before EU placement.

```bash
# 1. Confirm classification still correct (re-run classifier if system changed)
# 2. Confirm conformity assessment completed (if high-risk)
# 3. Confirm transparency requirements (Article 50) — for chatbots, deepfakes, emotion detection
# 4. Confirm post-market monitoring system (Article 72) is live
# 5. Confirm serious-incident reporting procedure (Article 73) is documented
# 6. For deployers: FRIA done (Article 27, if applicable); workers informed (Article 26(7))
# 7. For GPAI: Articles 51-55 obligations met if applicable
```

### Workflow 4: Annual Compliance Refresh (per organization, yearly)
**Goal:** re-verify classifications + obligations as the Act phases in.

1. List all AI systems on or planned for EU market
2. Run classifier for each — the Article 5 list grows only by amending legislation (Regulation (EU) 2026/1744 added points (ba) and (bb), from 2 Dec 2026), not by delegated act
3. Run obligation tracker — deadlines shift as the Act phases in (2025 → Art. 50 in Aug 2026 → new Art. 5 points and the Art. 50(2) legacy grace in Dec 2026 → Annex III high-risk Dec 2027 → Annex I Aug 2028, per Regulation (EU) 2026/1744). Re-check the dates on every refresh: the Omnibus showed they can move
4. For each high-risk system: verify post-market monitoring data flow + serious incident reporting capacity
5. Update Annex IV technical documentation per Article 11 ongoing requirement
6. Pair with ISO 42001 management review (Clause 9.3) if both operate

## Output Standards

```
**Bottom Line:** [one sentence — classification + most-significant obligation]
**Article Citation:** [Article + paragraph number; do not paraphrase without cite]
**The Decision:** [one of: classify | conformity-route | obligation-scope]
**The Evidence:** [Article + Annex references; classification confidence]
**How to Act:** [3 concrete next steps with owner + deadline aligned to phasing]
**Your Decision:** [the call for compliance officer or legal counsel — risk-class disputes, novel cases, GPAI threshold determinations]
```

## Adjacent Skills

- `ra-qm-team/skills/gdpr-dsgvo-expert/` — GDPR DPIA + lawful basis (most AI systems also trigger GDPR)
- `iso42001-specialist` — ISO 42001 AIMS (voluntary management system that satisfies parts of Article 17 QMS for providers)
- `ra-qm-team/skills/information-security-manager-iso27001/` — ISO 27001 for cybersecurity requirements (Article 15)
- `ra-qm-team/skills/risk-management-specialist/` — ISO 14971 risk management (referenced for safety-component AI under Article 6(1))
- `ra-qm-team/skills/mdr-745-specialist/` — MDR 2017/745 (medical-device AI overlap)
- `compliance-os/` — Meta-orchestrator for multi-framework programs
- `c-level-advisor/chief-ai-officer-advisor/` — Executive AI strategy

## References

- the `references/eu_ai_act_titles.md` section below — Titles I–XII Article-by-Article walkthrough with deployer/provider/importer/distributor obligation breakdown
- the `references/high_risk_systems_annex_iii.md` section below — Annex III 8 categories detailed + Article 6(2)–(3) interaction + carve-out test
- the `references/gpai_obligations.md` section below — Articles 51–55 GPAI track + systemic-risk threshold + transparency rules + Code of Practice status
- the `references/cross_framework_mapping_ai_act.md` section below — AI Act ↔ ISO 42001 ↔ NIST AI RMF ↔ GDPR control-level mapping

---

**Version:** 1.0.0
**Status:** Production Ready

## references/cross_framework_mapping_ai_act.md (inlined)

# EU AI Act ↔ ISO 42001 ↔ NIST AI RMF ↔ GDPR — Cross-Framework Mapping

This reference answers exactly one decision: **for each EU AI Act obligation, what existing framework evidence can I reuse?**

The point: minimize duplicate work. EU AI Act compliance for high-risk systems requires significant artefacts (Annex IV technical documentation, Article 9 risk management, Article 17 QMS, Article 72 post-market monitoring). Most of these can be satisfied — partly or fully — by evidence from existing ISO 42001 / ISO 27001 / GDPR programs.

## Framework Reuse Cheat Sheet

| EU AI Act requirement | Best reuse source | Reuse confidence |
|---|---|---|
| Article 9 Risk management system | ISO 42001 Clause 6.1 + ISO 23894 process | HIGH |
| Article 10 Data governance | ISO 42001 Annex A.7 + GDPR Art. 5 + Records of Processing (Art. 30) | HIGH |
| Article 11 Technical documentation (Annex IV) | ISO 42001 documented information (Clause 7.5) + Annex A.6.2.7 model cards | HIGH |
| Article 12 Logging | ISO 27001 A.8.15 + ISO 42001 A.9.4 | HIGH |
| Article 13 Instructions for use | ISO 42001 A.8.3 user information | HIGH |
| Article 14 Human oversight | ISO 42001 A.9 use of AI systems | MEDIUM (AI Act more prescriptive) |
| Article 15 Accuracy, robustness, cybersecurity | ISO 27001 (cybersecurity) + ISO 42001 A.6.2.4 V&V + NIST AI RMF MEASURE 2 | HIGH |
| Article 16 Provider obligations | ISO 42001 Clauses 5–6 leadership + responsibilities | MEDIUM |
| Article 17 Quality management system | ISO 42001 entire AIMS satisfies this in large part | HIGH (subject to Article 17(1) item-by-item check) |
| Article 26 Deployer obligations | ISO 42001 Annex A.9 + own operating discipline | MEDIUM |
| Article 27 FRIA (public sector) | ISO 42001 A.5 impact assessment + GDPR DPIA — both inputs | MEDIUM |
| Article 50 Transparency | New artifacts (Article 50 specific) — limited reuse | LOW |
| Article 72 Post-market monitoring | ISO 42001 A.9.3 monitoring + ISO 13485 PMS pattern | HIGH |
| Article 73 Serious-incident reporting | ISO 27001 A.6.8 information security event reporting + GDPR Art. 33 breach notification — extend | MEDIUM |

## Article-by-Article Detailed Mapping

### Article 9 — Risk Management System

**EU AI Act requirement:** establish, implement, document, maintain a risk management system across the AI lifecycle.

**Best reuse:**
- ISO/IEC 42001 Clause 6.1 + Annex A.5: provides the management-system framing
- ISO/IEC 23894:2023: provides the AI-specific risk methodology
- NIST AI RMF "MAP" + "MANAGE" functions: provides operational guidance

**Gap to fill:**
- Article 9(2)(c) requires "iterative" application across full lifecycle — operational discipline, not just artifact
- Article 9(5) requires testing of high-risk systems in real-world conditions or in test environments

### Article 10 — Data Governance

**EU AI Act requirement:** training, validation, test datasets meet quality criteria including:
- Article 10(3): "relevant, sufficiently representative, free of errors, complete"
- Article 10(2)(d): documentation of data origin and provenance
- Article 4a (replaced Article 10(5), deleted by Regulation (EU) 2026/1744): processing of special categories permissible, exceptionally, for bias detection and correction under conditions (a)-(f)

**Best reuse:**
- ISO 42001 Annex A.7.2 data management + A.7.3 data quality + A.7.4 data provenance + A.7.5 data preparation: direct overlap
- GDPR Article 5 (data minimisation), Article 6 (lawful basis), Article 30 (records of processing): for personal data
- ISO 8000 + DAMA-DMBOK 2: data-quality framework

**Gap to fill:**
- Article 4a bias-detection-specific processing of special categories — explicit DPIA + ISO 23894 risk treatment combination

### Article 11 — Technical Documentation (Annex IV)

**EU AI Act requirement:** maintain technical documentation per Annex IV (8 items).

**Best reuse per Annex IV item:**

| Annex IV item | Reuse source |
|---|---|
| 1. General description | ISO 42001 SKILL scope statement; ISO 27001 system documentation |
| 2. System elements (architecture, training data, validation, human oversight) | ISO 42001 Annex A.6 + A.7 + model card pattern (Mitchell 2019) |
| 3. Monitoring, functioning, control | ISO 42001 Annex A.9 + ISO 27001 A.8.15 logging |
| 4. Risk management | ISO 42001 Clause 6.1 + Annex A.5 |
| 5. Changes after market | ISO 27001 A.8.32 change management + ISO 42001 A.6.2.5 |
| 6. Harmonised standards applied | Standards register |
| 7. EU declaration of conformity | New artifact (signed at end) |
| 8. Post-market monitoring | ISO 42001 A.9.3 + ISO 13485 PMS pattern |

### Article 14 — Human Oversight

**EU AI Act requirement:** design + enable effective human oversight by natural persons to prevent/minimise risks. Including:
- Article 14(4)(a-e): oversight personnel must understand capabilities/limitations, remain aware of automation bias, correctly interpret output, decide not to use the output, intervene/halt operation

**Best reuse:**
- ISO 42001 Annex A.9.2 intended use + A.9 use of AI systems: partial coverage
- ISO 42001 Clause 7.2 competence (define competence for oversight personnel)
- Workplace operating discipline (procedure for halting + escalating)

**Gap to fill:**
- Article 14 is more prescriptive than ISO 42001 — requires explicit design for the 5 oversight capabilities. Build the design artefact net-new.

### Article 17 — Quality Management System

**EU AI Act requirement:** providers shall put in place QMS ensuring compliance. Article 17(1)(a)–(m) lists 13 items the QMS must include.

**Best reuse:**
- ISO 42001 AIMS: satisfies most Article 17(1) items
- ISO 9001 / ISO 13485 (if already operated): satisfies the "general QMS" framing
- Map each Article 17(1) item against ISO 42001 evidence to identify any remaining gap

**Article 17(1) item-by-item mapping to ISO 42001:**

| Article 17(1) item | ISO 42001 reference |
|---|---|
| (a) Compliance strategy | Clause 5.2 AI policy |
| (b) Techniques for design/development/QA | Annex A.6 lifecycle |
| (c) Examination, testing, validation procedures | Annex A.6.2.4 V&V |
| (d) Technical specs + standards applied | Clause 7.5 documented information |
| (e) Data management procedures | Annex A.7 |
| (f) Risk management system | Clause 6.1 + Annex A.5 |
| (g) Post-market monitoring | Annex A.9.3 |
| (h) Reporting of serious incidents | Annex A.8.4 |
| (i) Communication w/ authorities, notified bodies, suppliers | Annex A.10 + Clause 7.4 |
| (j) Internal record-keeping system | Clause 7.5 + Annex A.9.4 logging |
| (k) Resource management including supply security | Annex A.4 |
| (l) Accountability framework | Annex A.3 |
| (m) Internal audit + management review | Clause 9.2 + 9.3 |

This is the closest framework alignment in the entire mapping — ISO 42001 is essentially the AI-specific operating model for Article 17.

### Article 26 — Deployer Obligations

**EU AI Act requirement:** use AI per provider's instructions, assign human oversight, ensure input data quality, monitor + cease use if Article 79 risk, retain logs ≥ 6 months, inform workers.

**Best reuse:**
- ISO 42001 Annex A.9 use of AI systems: partial
- Existing operational procedures (HR notification for workforce-impacting AI)

**Gap to fill:** Article 26 is operationally specific; build deployer-procedure net-new with reuse cross-references.

### Article 50 — Transparency

**EU AI Act requirement:** disclose AI interaction; mark synthetic content; disclose emotion/biometric categorisation; disclose deepfakes.

**Best reuse:** none direct. New UX/disclosure artefacts required.

**Cross-reference:** ISO 42001 Annex A.8 information for interested parties (overlap on framing only).

### Article 72 — Post-Market Monitoring

**EU AI Act requirement:** establish + document post-market monitoring system collecting, documenting, analysing data on performance throughout lifetime.

**Best reuse:**
- ISO 42001 Annex A.9.3 monitoring: direct overlap
- ISO 13485 post-market surveillance pattern (for medical-device AI providers): proven operational template
- NIST AI RMF MEASURE 4 + MANAGE 4: methodology

### Article 73 — Serious-Incident Reporting

**EU AI Act requirement:** report serious incidents (Article 3(49)) to market surveillance authority — 15 days general, 2 days for critical infrastructure.

**Best reuse:**
- ISO 27001 A.6.8 information security event reporting: process framework
- GDPR Article 33 personal data breach notification: 72-hour pattern
- ISO 13485 vigilance reporting (medical devices)

**Gap to fill:** Article 73 has its own serious-incident definition + report content; align reporting template with the regulation specifically.

## NIST AI RMF ↔ EU AI Act Cross-Walk

NIST AI RMF is voluntary US guidance but maps cleanly to EU AI Act provisions:

| NIST AI RMF function | EU AI Act articles satisfied (partial) |
|---|---|
| GOVERN | Articles 16, 17, 26 (broad governance) |
| MAP | Articles 9 (risk identification), 10 (data) |
| MEASURE | Articles 15 (accuracy/robustness/cybersecurity), 9 (risk evaluation) |
| MANAGE | Articles 9 (risk treatment), 26 (deployer monitoring) |

A mature NIST AI RMF program covers ~70% of EU AI Act high-risk system obligations operationally.

## GDPR ↔ EU AI Act Interaction

The two regulations interact heavily. Recital 10 + Article 10 of the AI Act + EDPB Opinion 28/2024 (Dec 2024) establish:

1. **AI Act does not modify GDPR.** GDPR continues to apply in full to personal data processing in AI systems.
2. **Article 4a AI Act** (added by Regulation (EU) 2026/1744, replacing the deleted Article 10(5)) permits exceptional processing of special categories of personal data for bias detection and correction, only under its conditions (a)-(f). Since 2026/1744 it also covers providers and deployers of non-high-risk systems and models, without making bias detection mandatory. GDPR Article 9 still applies in full.
3. **DPIA + FRIA overlap (Article 27 AI Act).** Both can be integrated into a single impact-assessment artefact for public-sector deployers of high-risk AI systems.
4. **Right to explanation (Article 86 AI Act + Article 22 GDPR).** Article 86 strengthens individual rights for high-risk AI decisions.

## When This Reference Doesn't Help

- **ISO 42001 deep-dive.** See `iso42001-specialist`.
- **Single-framework audit simulation.** See `compliance-os/scripts/audit_simulator.py`.
- **Specific NIST AI RMF Playbook entries.** Refer to NIST AI 100-1 directly.

---

**Source authorities (non-exhaustive):**

- **Regulation (EU) 2024/1689** — the AI Act
- **ISO/IEC 42001:2023** — AI Management System
- **ISO/IEC 23894:2023** — AI risk management process
- **ISO/IEC 27001:2022** — Information security management
- **NIST AI Risk Management Framework 1.0** (Jan 2023) + Generative AI Profile (NIST AI 600-1, July 2024)
- **General Data Protection Regulation (EU) 2016/679** — GDPR
- **EDPB Opinion 28/2024** — AI models and personal data (December 2024)
- **EDPS** — interpretive opinions on AI Act ↔ GDPR interaction
- **European Commission** — Article 17 implementing guidance (continuously updated)
- **BSI** — Cross-walking ISO 42001 and EU AI Act (white paper 2024)
- **IAPP** — EU AI Act Tracker + AI Governance Center materials

## references/eu_ai_act_titles.md (inlined)

# EU AI Act (Regulation (EU) 2024/1689) — Titles I–XII Walkthrough

This reference answers exactly one decision: **what does each Title of the Act actually require, and which Articles do I cite in compliance artifacts?**

Pair with `scripts/ai_system_risk_classifier.py` to map a system to obligations.

## Structure of the Regulation

The Act has 13 Titles + 13 Annexes. Adopted as Regulation (EU) 2024/1689 (the "AI Act"); published in OJEU L on 12 July 2024; entered into force 1 August 2024 (Article 113).

## Title I — General Provisions (Articles 1–4)

| Article | Topic | Key requirement |
|---|---|---|
| **1** | Subject matter | Establishes harmonised rules for AI systems placed on EU market, used or put into service |
| **2** | Scope | Applies to providers, deployers, importers, distributors, authorized representatives. Extraterritorial: applies to non-EU providers placing systems on EU market. Excludes military / national security / pure scientific research |
| **3** | Definitions | "AI system" (Article 3(1)): a machine-based system designed to operate with varying levels of autonomy that may exhibit adaptiveness after deployment; infers from input how to generate outputs (predictions, content, recommendations, decisions). Per Commission Feb 2025 Guidelines, excludes simple rule-based systems with no adaptiveness |
| **4** | AI literacy | **Applies from 2 Feb 2025; replaced by Regulation (EU) 2026/1744.** Providers and deployers "shall take measures to support" the AI literacy of their staff; the text no longer requires any specific level of literacy (Art 4(1) as replaced). The Commission publishes practical examples (Art 4(2)) and the Board adopts recommendations (Art 4(3)) 🟢 |
| **4a** | Special categories of personal data for bias detection | **New, added by 2026/1744; replaces Art 10(5), which is deleted.** Providers of high-risk systems may exceptionally process special-category data for bias detection and correction under Art 10(2)(f)-(g), subject to conditions (a)-(f) (Art 4a(1)). Providers and deployers of other AI systems and models, and deployers of high-risk systems, may do so where strictly necessary under the same conditions (Art 4a(2)); this creates no obligation to run bias detection 🟢. GDPR Art 9(2) still needs its own legal basis 🔴 (our reading; check with your DPO) |

## Title II — Prohibited AI Practices (Article 5)

**In force from 2 Feb 2025.** Penalty: up to EUR 35M or 7% worldwide annual turnover (Article 99).

8 prohibited categories per Article 5(1):

- **(a)** Subliminal techniques beyond awareness causing harm
- **(b)** Exploitation of vulnerabilities (age, disability, socioeconomic situation)
- **(c)** Social scoring by public authorities causing detrimental treatment
- **(d)** Predictive policing based solely on profiling natural persons (with narrow law-enforcement exceptions per Article 5(2))
- **(e)** Untargeted scraping of facial images for facial recognition databases
- **(f)** Emotion recognition in workplace and educational institutions
- **(g)** Biometric categorisation by sensitive attributes (race, religion, political opinions, sexual orientation, etc.)
- **(h)** Real-time remote biometric identification in publicly accessible spaces for law-enforcement purposes (with narrow Article 5(2)(d)–(h) exceptions)

**Added by Regulation (EU) 2026/1744 (apply from 2 Dec 2026 🟡: date per ActuIA, HAQQ and euai-act; the Art 113 text was not read verbatim):**

- **(ba)** AI systems that generate or manipulate realistic images, video, audio or similar material of an identifiable person's intimate parts or sexually explicit activity without freely given, specific, informed, unambiguous and explicit consent 🟢
- **(bb)** AI systems that generate or manipulate child sexual abuse material within Directive 2011/93/EU, Art 2(c) and (e), except where a national "without right" defence applies 🟢
- **Scope (Art 5(1a)):** a provider is caught where that generation is the intended purpose, or a reasonably foreseeable and reproducible outcome without adequate safeguards; a deployer only where it uses the system for that purpose 🟢. A general-purpose image or video generator therefore needs documented safeguards, not just terms of use 🔴 (our reading; a market surveillance authority may set the "adequate safeguards" bar higher)

## Title III — High-Risk AI Systems (Articles 6–49)

The densest part of the regulation. **Annex III stand-alone high-risk obligations apply from 2 Dec 2027; Annex I sectoral (product-embedded) from 2 Aug 2028**, per Regulation (EU) 2026/1744 (the AI Omnibus, in force 27 Jul 2026), which deferred the original 2 Aug 2026 / 2027 dates. Article 50 transparency obligations were not deferred and apply from 2 Aug 2026.

### Chapter 1 — Classification (Articles 6–7)

- **Article 6(1)** + Annex I: AI systems that are safety components of products covered by sectoral law (machinery, toys, medical devices, etc.) are high-risk
- **Article 6(2)** + Annex III: AI systems in 8 categories (biometrics, critical infrastructure, education, employment, essential services, law enforcement, migration, justice) are high-risk
- **Article 6(3)**: carve-out — a system in Annex III is NOT high-risk if it performs a narrow procedural task, improves a previously completed human activity, detects decision-making patterns without replacing human assessment, or performs a preparatory task. **Profiling overrides the carve-out** (Article 6(3) last sentence)

See `high_risk_systems_annex_iii.md` for the detailed Annex III walkthrough.

### Chapter 2 — Requirements for High-Risk Systems (Articles 8–17)

| Article | Requirement |
|---|---|
| **8** | Compliance with all Section 2 requirements |
| **9** | Risk management system across full lifecycle |
| **10** | Data governance: training/validation/test datasets quality + bias examination. Art 10(5) deleted by 2026/1744; special-category processing for bias now sits in Art 4a |
| **11** | Technical documentation per Annex IV |
| **12** | Automatic event logging |
| **13** | Transparency + instructions for use to deployers |
| **14** | Human oversight design |
| **15** | Accuracy, robustness, cybersecurity |
| **16** | General provider obligations + named contact person |
| **17** | Quality management system (provider) |

### Chapter 3 — Obligations of Actors (Articles 22–27)

| Article | Topic | Applies to |
|---|---|---|
| **22** | Authorized representative | Non-EU providers must appoint one |
| **23** | Importer obligations | Verify provider conformity assessment before import |
| **24** | Distributor obligations | Verify CE marking before making available |
| **25** | Responsibilities along the value chain | Substantial modification turns deployer into provider |
| **26** | Deployer obligations | Use per instructions; human oversight; input data; logs; transparency |
| **27** | Fundamental Rights Impact Assessment (FRIA) | Public-sector deployers + essential-services deployers of high-risk |

### Chapter 4 — Notified Bodies (Articles 28–39)

Procedures for designating + monitoring notified bodies (involved in Module H conformity assessment per Annex VII).

### Chapter 5 — Standards, Conformity Assessment, Certificates, Registration (Articles 40–49)

| Article | Topic |
|---|---|
| **40** | Harmonised standards — presumption of conformity |
| **41** | Common specifications (where standards lacking) |
| **43** | Conformity assessment procedure (Module A internal control vs Module H notified body) |
| **47** | EU declaration of conformity (provider signs; 10-year retention) |
| **48** | CE marking |
| **49** | Registration in EU database (Article 71) for Annex III systems |

## Title IV — Transparency Obligations (Article 50)

**Applies from 2 Aug 2026** (Art 113; not deferred by 2026/1744). Generative systems placed on the market before 2 Aug 2026 have until **2 Dec 2026** for Art 50(2) only (new Art 111(4) 🟡; recital 38 of 2026/1744 confirms a four-month transitional period 🟢). Art 50(1) and 50(4) get no grace 🟡.

| Article 50 paragraph | Requirement |
|---|---|
| **50(1)** | Disclose AI interaction (chatbots): natural persons must be informed |
| **50(2)** | Mark synthetic content (machine-readable) as AI-generated |
| **50(3)** | Disclose emotion recognition / biometric categorisation to subjects (outside Article 5 prohibition) |
| **50(4)** | Disclose deepfakes (image/audio/video) — exception for art, satire, security |

## Title V — General-Purpose AI Models (Articles 51–55)

**In force from 2 Aug 2025.** See `gpai_obligations.md` for the detailed walkthrough.

| Article | Topic |
|---|---|
| **51** | Classification of GPAI with systemic risk (training compute ≥ 10²⁵ FLOPs) |
| **52** | Procedure for adding/removing systemic-risk designation |
| **53** | Obligations for ALL GPAI providers (technical docs, transparency to downstream, copyright policy, training data summary) |
| **54** | Authorized representative for non-EU GPAI providers |
| **55** | Additional obligations for systemic-risk GPAI (model evaluations, adversarial testing, incident reporting, cybersecurity) |

## Title VI — Measures in Support of Innovation (Articles 57–63)

| Article | Topic |
|---|---|
| **57** | AI regulatory sandboxes: at least one national sandbox operational by **2 Aug 2027** (Art 57(1) as amended by 2026/1744; was 2 Aug 2026). The AI Office may run a Union-level sandbox with priority access for SMEs and small mid-caps (new Art 57(3a)) 🟢 |
| **58** | Modalities for sandboxes |
| **59** | Further processing of personal data for AI development in sandboxes |
| **60** | Real-world testing of high-risk systems outside sandboxes |
| **62** | SME / start-up specific measures |

## Title VII — Governance (Articles 64–70)

| Article | Body |
|---|---|
| **64** | European Artificial Intelligence Office (the "AI Office") |
| **65** | European AI Board |
| **66** | Member State national competent authorities |
| **67** | Advisory Forum (industry + civil society) |
| **68** | Scientific Panel of independent experts |

## Title VIII — EU Database (Article 71)

EU-wide database of stand-alone high-risk Annex III AI systems. Provider registration before placing on market.

## Title IX — Post-Market Monitoring, Information Sharing, Market Surveillance (Articles 72–84)

| Article | Topic |
|---|---|
| **72** | Provider post-market monitoring system |
| **73** | Serious-incident reporting (provider) — 15 days general; 2 days for critical infrastructure |
| **74** | Market surveillance + AI Office cooperation |
| **75** | As amended by 2026/1744: the AI Office is exclusively competent for AI systems built on a GPAI model by the same provider or undertaking (except Annex I products, Annex III points 2 and 8, and Art 74(6) systems), and for systems that are or sit inside a VLOP or VLOSE (Art 75(1)). New Arts 75a-75b give it investigation, inspection and binding-commitment powers 🟢. A company integrating a third party's model stays with the national authority 🟡 |
| **76–84** | Market surveillance powers, enforcement, mutual assistance |

## Title X — Codes of Conduct and Guidelines (Articles 95–96)

Voluntary codes of conduct extending Title III principles to non-high-risk systems. Commission may issue guidelines.

## Title XI — Delegated and Implementing Acts (Articles 97–98)

Commission powers to update Annexes (notably Annex III categories) via delegated acts.

## Title XII — Final Provisions (Articles 99–113)

| Article | Topic |
|---|---|
| **99** | Penalties: up to EUR 35M / 7% turnover (Article 5); EUR 15M / 3% (most high-risk); EUR 7.5M / 1% (incorrect info) |
| **102** | Amendments to other regulations (medical devices, etc.) |
| **113** | Entry into force + application phasing (amended by 2026/1744: Annex III high-risk 2 Dec 2027, Annex I 2 Aug 2028) |

## Annexes — At a Glance

| Annex | Topic |
|---|---|
| **I** | List of EU sectoral product legislation (machinery, toys, MDR, IVDR, etc.) — Article 6(1) trigger |
| **II** | List of Union harmonisation legislation |
| **III** | High-risk AI systems referred to in Article 6(2) — 8 categories |
| **IV** | Technical documentation referred to in Article 11 (8 items) |
| **V** | EU declaration of conformity (Article 47) |
| **VI** | Conformity assessment Module A — Internal Control |
| **VII** | Conformity assessment Module H — Full Quality Assurance |
| **VIII** | Information to be submitted upon registration in EU database (Article 71) |
| **IX** | Information for testing in real-world conditions (Article 60) |
| **X** | Union legislative acts on large-scale IT systems |
| **XI** | Technical documentation for GPAI providers (Article 53) |
| **XII** | Transparency information for downstream providers (Article 53(1)(b)) |
| **XIII** | Designation of GPAI with systemic risk (Article 51 criteria) |

## When This Reference Doesn't Help

- **Specific Annex III high-risk system classification.** See `high_risk_systems_annex_iii.md`.
- **GPAI obligations detail.** See `gpai_obligations.md`.
- **Cross-walking to ISO 42001 / NIST AI RMF.** See `cross_framework_mapping_ai_act.md`.

---

**Source authorities (non-exhaustive):**

- **Regulation (EU) 2024/1689** — the AI Act (the binding regulation; published in OJEU L on 12 July 2024)
- **Regulation (EU) 2026/1744** of 8 July 2026 (Digital Omnibus on AI), OJ L 24.7.2026, in force 27 Jul 2026 — https://eur-lex.europa.eu/legal-content/EN/TXT/PDF/?uri=OJ%3AL_202601744 (Art 1 amendments to Arts 4, 4a, 5, 10, 43, 57, 75 read on 26 Nov 2026; Arts 99, 111 and 113 not read verbatim)
- **ActuIA**, "AI Act: obligations in force and delays under omnibus 2026/1744", 6 Oct 2026; **HAQQ**, "EU AI Act Amendments 2026", updated 22 Oct 2026 — secondary, used for the 2 Dec 2026 and Art 111(4) dates
- **European Commission** — Guidelines on the definition of an AI system (Feb 2025)
- **European Commission** — Guidelines on prohibited AI practices (Feb 2025)
- **European Commission Q&A** — AI Act explanatory materials (continuously updated)
- **European Data Protection Board (EDPB)** — Opinion 28/2024 (Dec 2024) on personal-data processing in AI models
- **European Data Protection Supervisor (EDPS)** — AI Act commentary + GDPR-AI Act interaction
- **ENISA** — Multilayer Framework for Good Cybersecurity Practices for AI (Mar 2023)
- **IAPP** — EU AI Act Tracker (continuously updated practitioner reference)
- **CEN-CENELEC JTC 21** — harmonised standards work programme (Article 40 reference)

## references/gpai_obligations.md (inlined)

# GPAI Obligations — Articles 51–55 + Annex XI–XIII

This reference answers exactly one decision: **is a foundation model a GPAI, does it have systemic risk, and what obligations apply?**

## What is GPAI?

Per **Article 3(63)**, a "general-purpose AI model" is:

> an AI model, including where such an AI model is trained with a large amount of data using self-supervision at scale, that displays significant generality and is capable of competently performing a wide range of distinct tasks regardless of the way the model is placed on the market and that can be integrated into a variety of downstream systems or applications.

In practice: foundation models such as large language models, multimodal models, diffusion models for image/video generation. The distinguishing characteristic is generality + integration into downstream systems.

GPAI is governed by **Title V** (Articles 51–55), separate from the high-risk AI system regime in Title III. A given application can simultaneously be a GPAI provider AND a high-risk system provider (e.g., a downstream provider fine-tuning a foundation model for credit scoring).

## Systemic-Risk GPAI Designation (Article 51)

A GPAI model is presumed to have systemic risk if **either**:

- **Article 51(1)(a):** trained with compute > 10²⁵ floating-point operations (FLOPs), OR
- **Article 51(1)(b):** designated by Commission decision based on Annex XIII criteria

**Article 51(3)** provides a list of Annex XIII criteria for designation: model capabilities, parameter count, dataset size + quality, autonomy, modalities, scalability, reach to internal market, registered business users.

A provider may contest a presumption (Article 52) by submitting evidence to Commission. Commission may also designate a model with systemic risk even if below the FLOPs threshold.

## Article 53 — Obligations for ALL GPAI Providers

In force from 2 Aug 2025.

| Article | Obligation |
|---|---|
| **53(1)(a)** | Draw up and keep up-to-date technical documentation of the model (per Annex XI) — model architecture, training process, training compute, energy consumption, evaluation results, limitations |
| **53(1)(b)** | Make information available to downstream providers integrating the model (per Annex XII) — intended uses, technical means for integration, computational + hardware requirements |
| **53(1)(c)** | Put in place policy to comply with EU copyright law (training data + outputs) |
| **53(1)(d)** | Draw up and publicly publish a sufficiently detailed summary about content used for training |

**Annex XI items (technical documentation for GPAI):**

1. General description of GPAI model (intended tasks, architecture, integration paradigm)
2. Detailed description (training process, design choices, training data sources, energy consumption)
3. Training process (compute, data, methodology)
4. Information for downstream providers

**Annex XII items (transparency to downstream providers):**

1. General description (capabilities, modalities, intended uses)
2. Acceptable use policy
3. Technical means + computational requirements
4. Evaluation results + limitations

## Article 54 — Authorized Representative for Non-EU GPAI Providers

GPAI providers established outside the EU must appoint, by written mandate, an authorized representative established in the EU. The representative:

- Holds the technical documentation (Annex XI)
- Holds the information for downstream providers (Annex XII)
- Cooperates with AI Office and national authorities
- May terminate the mandate if provider refuses to cooperate with Article 53 obligations

This parallels the Article 22 representative obligation for non-EU providers of high-risk AI systems.

## Article 55 — Additional Obligations for Systemic-Risk GPAI

Applies only to GPAI designated under Article 51.

| Obligation | Detail |
|---|---|
| **Model evaluations** | Including adversarial testing — identify + mitigate systemic risks |
| **Systemic risk assessment** | Track risk along entire lifecycle |
| **Serious incident reporting** | Document + report serious incidents and possible corrective measures to AI Office without undue delay |
| **Cybersecurity** | Ensure adequate level of cybersecurity protection for the model + the physical infrastructure |

Penalties for systemic-risk GPAI non-compliance: up to EUR 15M or 3% of worldwide annual turnover per Article 101.

## Code of Practice (Article 56) — Bridging Instrument

The AI Office facilitates a **Code of Practice** for GPAI providers covering Article 53 and 55 obligations. The Code is voluntary but provides a presumption of compliance. The first Code is expected to be finalised by 2 Aug 2025 (with iteration thereafter).

**Practical implication:** until harmonised standards are published under Article 40 for GPAI (not yet available as of mid-2026), the Code of Practice is the primary "what does compliance look like" reference.

## Provider-of-System vs Provider-of-Model Boundaries

A common ambiguity: when does a downstream provider become a GPAI provider in their own right?

Per **Article 25(3)**: a downstream provider that **substantially modifies** a GPAI model (e.g., extensive fine-tuning that changes the model's intended purpose) becomes a GPAI provider with its own Article 53 obligations.

Per **Article 25(1)**: if a downstream provider integrates a GPAI model into a high-risk AI system, the downstream provider remains the high-risk AI system's provider with Title III obligations; the GPAI model's provider retains its Article 53 + (if applicable) Article 55 obligations.

The Commission Q&A and emerging Code of Practice provide more detail on "substantial modification" boundary.

## Practical Decision Tree

```
Is the model a GPAI per Article 3(63)?
   ├─ No  → Not GPAI. Apply standard high-risk rules if applicable.
   └─ Yes → Article 53 obligations apply.
            └─ Training compute > 10^25 FLOPs OR Commission-designated?
                  ├─ No  → Article 53 only.
                  └─ Yes → Article 53 + Article 55 (systemic-risk additional obligations).
```

## When This Reference Doesn't Help

- **Article 5 prohibitions applied to GPAI use cases.** See `eu_ai_act_titles.md` Title II.
- **Article 40 harmonised standards for GPAI.** Not published as of mid-2026; CEN-CENELEC JTC 21 work in progress.
- **Open-source GPAI carve-out (Article 53(2)).** GPAI models released under free + open-source license can be exempt from some Article 53 obligations IF they do not have systemic risk. Article 53(2) specifies the exact exemption scope.

---

**Source authorities (non-exhaustive):**

- **Regulation (EU) 2024/1689** — Articles 3(63), 51–55, Annex XI–XIII (binding)
- **European AI Office** — GPAI Code of Practice (published in drafts during 2024–2025)
- **European Commission** — GPAI guidance Q&A
- **NIST** — Generative AI Profile (NIST AI 600-1, July 2024) — voluntary US guidance with conceptual overlap to Article 55 model-evaluation requirements
- **Stanford CRFM** — Foundation Model Transparency Index (2023–) — practitioner benchmark of GPAI disclosure practices
- **MIT** — AI Risk Repository (continuously updated)
- **IAPP** — GPAI Tracker section of EU AI Act Tracker
- **Open Future / Knowledge Rights 21** — Code of Practice + copyright analysis (civil society input)
- **Mozilla / Hugging Face / GitHub** — open-source GPAI submissions to the Commission consultation on Article 53(2) exemption

## references/high_risk_systems_annex_iii.md (inlined)

# Annex III High-Risk AI Categories + Article 6(2)–(3) Decision Tree

This reference answers exactly one decision: **for a given AI system, is it Annex III high-risk, and does any Article 6(3) carve-out apply?**

Pair with `scripts/ai_system_risk_classifier.py` for the decision-tree implementation.

## The Article 6 Decision Order

```
1. Article 5 — prohibited?         → YES: STOP. Prohibited. Cannot place on market.
2. Article 6(1) + Annex I product? → YES: high-risk per sectoral law (e.g., MDR 745 medical device with AI safety component)
3. Article 6(2) + Annex III?       → YES: enter Article 6(3) carve-out check
4. Article 6(3) carve-out applies?  → YES (and no profiling): NOT high-risk
                                    → NO  (or profiling present): high-risk
5. Article 50 transparency trigger? → YES: limited-risk
6. Default                          → minimal-risk
```

## Annex III — The 8 Categories (Article 6(2))

### §1 — Biometrics (the heaviest category)

- Remote biometric identification systems
- Biometric categorisation according to sensitive or protected attributes (where not prohibited under Article 5)
- Emotion recognition (where not prohibited under Article 5)

**Conformity assessment:** per Article 43(1), the provider chooses Module A (Annex VI, internal control) or Module H (Annex VII, notified body) where it applied harmonised standards or common specifications. Module H is required where they do not exist, were not applied or were applied only in part, or a standard was published with a restriction.

**Carve-out applicability:** Article 6(3) carve-outs do NOT apply to biometric ID systems performing biometric verification. Carve-out can apply to other Annex III §1 systems only if profiling is absent.

### §2 — Critical Infrastructure

- AI used as safety component in management/operation of road, rail, air, water, gas, electricity, heating

**Carve-out applicability:** rarely satisfied — safety components by definition affect critical operation.

### §3 — Education and Vocational Training

- Determining access, admission, or assignment to educational institutions
- Evaluating learning outcomes including in steering learning process
- Assessing appropriate level of education for an individual
- Monitoring and detecting prohibited behaviour during tests

**Carve-out applicability:** narrow procedural tasks (e.g., automatic answer-sheet OCR) may carve out; substantive evaluation does not.

### §4 — Employment, Workers Management, Self-Employment Access (a frequent trigger)

- Recruitment / selection (e.g., placing targeted job ads, screening applications, evaluating candidates)
- Decisions about promotion, termination, task allocation based on individual behaviour or traits
- Monitoring/evaluating performance + behaviour

**Carve-out applicability:** profiling of natural persons is always present in employment AI by definition (Article 6(3) last sentence overrides carve-out claim).

### §5 — Access to Essential Private and Public Services

- Public benefits and services (eligibility evaluation)
- Credit scoring of natural persons (with limited exception for fraud detection)
- Risk assessment + pricing of life and health insurance
- Emergency dispatch services (police, fire, ambulance) prioritisation

**Carve-out applicability:** profiling typically present; carve-out rare.

### §6 — Law Enforcement (high political sensitivity)

- Risk assessment of natural persons becoming offender or victim
- Polygraphs and similar
- Reliability evaluation of evidence
- Predictive policing (subject to Article 5 prohibition limits)
- Profiling of natural persons under Article 3(4) GDPR

**Carve-out applicability:** rarely applicable; political bar high.

### §7 — Migration, Asylum, Border Control Management

- Polygraphs and similar
- Risk assessment of natural persons crossing borders
- Examination of applications for asylum, visa, residence permits
- Identifying / verifying natural persons at borders (except routine document checks)

**Carve-out applicability:** rarely applicable.

### §8 — Administration of Justice and Democratic Processes

- Assisting judicial authority in interpretation of facts and law and applying law to facts
- Influencing the outcome of elections or referendums or natural persons' voting behaviour (excludes purely organizational/logistical uses)

**Carve-out applicability:** rarely applicable in substantive use; logistical electoral systems may carve out.

## Article 6(3) Carve-Out Test

Per Article 6(3), an Annex III AI system is NOT high-risk if **at least one** of these conditions is met AND no profiling occurs:

| Carve-out | Description | Example |
|---|---|---|
| **(a)** | Performs a narrow procedural task | Automatic spell-check on application forms |
| **(b)** | Improves the result of a previously completed human activity | Polish-up tool applied after human-drafted decision |
| **(c)** | Detects decision-making patterns or deviations from prior decision-making patterns without replacing or influencing the human assessment | Auditing tool that flags inconsistency in past human decisions but does not generate decisions |
| **(d)** | Performs a preparatory task to an assessment relevant for the purposes referred to in Annex III | Organizing applications by submission date before human review |

**Critical override (last sentence of Article 6(3)):** if the AI system performs **profiling of natural persons**, it remains high-risk regardless of carve-out claim. Profiling is defined by Article 4(4) of GDPR: any form of automated processing of personal data consisting of using personal data to evaluate certain personal aspects relating to a natural person.

In practice: most decision-support / decision-making AI involving natural persons performs profiling. Carve-out works for narrow procedural / preparatory / aggregation tools, not for substantive evaluation.

## Provider's Article 6(4) Documentation Duty

If a provider claims Article 6(3) carve-out for an Annex III system, the provider must:
1. Document the rationale before placing on market
2. Register the system in the EU database (Article 71)
3. Make documentation available to national competent authorities on request

Failure to document the carve-out claim properly is itself a compliance failure subject to Article 99 penalties.

## Real-World Decision Heuristic

For each AI system, ask in order:

1. **Does it touch hiring, credit, insurance, education, law enforcement, migration, justice, or critical infrastructure?** If yes, continue. If no, skip to step 4.
2. **Does it influence (not just inform) decisions about natural persons?** If yes → high-risk per Annex III. Conformity assessment required.
3. **If it only informs / does narrow procedural work AND there's no profiling:** carve-out may apply. Document thoroughly. Still register if Annex III §1 / §6 / §7.
4. **Does it interact directly with natural persons, generate synthetic content, or do emotion recognition outside Article 5?** Article 50 transparency applies (limited-risk).
5. **Otherwise:** minimal-risk.

## When This Reference Doesn't Help

- **Whether a system is "an AI system" at all (Article 3(1)).** See Commission Guidelines Feb 2025.
- **Annex I sectoral product law overlap.** See sectoral regulation (MDR 745, machinery, toys, etc.).
- **GPAI separate track.** See `gpai_obligations.md`.

---

**Source authorities (non-exhaustive):**

- **Regulation (EU) 2024/1689** — Articles 5, 6, 7 and Annex III (binding text)
- **European Commission** — Guidelines on prohibited AI practices (Feb 2025)
- **European Commission** — Article 6(3) implementing guidelines (expected; check current Commission communications)
- **European Data Protection Board** — Opinion 28/2024 (Article 6 GDPR + AI Act interaction)
- **EDPS** — interpretive guidance on biometric and profiling provisions
- **Future of Life Institute** — Annex III decision tree (community reference)
- **IAPP EU AI Act Tracker** — running practitioner interpretation
- **National AI authorities** (per Article 70) — emerging Member State guidance: BfDI (Germany), CNIL (France), AEPD (Spain) AI position papers

## scripts/ai_act_obligation_tracker.py (inlined — save as ai_act_obligation_tracker.py to run)

```python
#!/usr/bin/env python3
"""ai_act_obligation_tracker.py — EU AI Act per-role obligation matrix.

Stdlib-only. Given an organization's role(s) per Article 25 (provider, deployer,
importer, distributor, authorized representative) and AI system tier(s), produces
a deadline-sorted obligation matrix tied to the Act's phased application:
  - 2 Feb 2025: Article 5 prohibitions + Article 4 AI literacy
  - 2 Aug 2025: GPAI Articles 51-55 + governance + penalties
  - 2 Aug 2026: Article 50 transparency obligations
  - 2 Dec 2026: new Article 5(1)(ba)/(bb) prohibitions (non-consensual intimate
    imagery, CSAM) + Article 50(2) marking for generative systems placed on the
    market before 2 Aug 2026 (Article 111(4) grace)
  - 2 Dec 2027: Annex III stand-alone high-risk obligations
  - 2 Aug 2028: Annex I sectoral (product-embedded) high-risk obligations

High-risk dates follow Regulation (EU) 2026/1744 (the AI Omnibus, OJ 24 Jul
2026, in force 27 Jul 2026), which deferred them from 2 Aug 2026 / 2027.

Deterministic logic referencing Articles 16, 22, 23, 24, 25, 26, 27, 50,
51-55, 72, 73 + phasing per Article 113.

Input schema (JSON):
{
  "organization": "Acme AI Inc.",
  "establishment": "non_eu",          # eu | non_eu
  "roles": [
    {"role": "provider", "systems_tier": "high_risk"},
    {"role": "deployer", "systems_tier": "high_risk", "public_sector": false},
    {"role": "deployer", "systems_tier": "limited_risk"}
  ],
  "deploys_gpai": true,
  "gpai_systemic_risk": false,
  "provides_generative_ai": true,     # optional: generates synthetic content (Art 50(2))
  "generative_on_market_before_2026_08_02": false
}

Usage:
    python ai_act_obligation_tracker.py
    python ai_act_obligation_tracker.py path/to/roles.json
    python ai_act_obligation_tracker.py roles.json --output json
"""

import argparse
import json
import sys
from typing import Any, Dict, List


SAMPLE: Dict[str, Any] = {
    "organization": "Acme AI Inc.",
    "establishment": "non_eu",
    "roles": [
        {"role": "provider", "systems_tier": "high_risk"},
        {"role": "deployer", "systems_tier": "high_risk", "public_sector": False},
        {"role": "deployer", "systems_tier": "limited_risk"},
    ],
    "deploys_gpai": True,
    "gpai_systemic_risk": False,
    "provides_generative_ai": True,
    "generative_on_market_before_2026_08_02": True,
}


# Phasing reference (Article 113 as amended by Regulation (EU) 2026/1744)
PHASE_DATES = {
    "article_5_prohibitions": "2025-02-02",
    "article_4_ai_literacy": "2025-02-02",
    "gpai_articles_51_55": "2025-08-02",
    "governance_penalties": "2025-08-02",
    "article_50_transparency": "2026-08-02",
    "article_5_new_prohibitions": "2026-12-02",
    "article_50_2_legacy_grace": "2026-12-02",
    "title_iii_high_risk_general": "2027-12-02",
    "title_iii_annex_i_sectoral": "2028-08-02",
}


# Obligations per role + tier
PROVIDER_HIGH_RISK = [
    ("Article 9 — Establish risk management system across the full AI lifecycle", "title_iii_high_risk_general"),
    ("Article 10 — Data governance: training/validation/test data quality + bias mitigation", "title_iii_high_risk_general"),
    ("Article 11 — Maintain technical documentation per Annex IV", "title_iii_high_risk_general"),
    ("Article 12 — Implement automatic event logging", "title_iii_high_risk_general"),
    ("Article 13 — Provide instructions for use to deployers", "title_iii_high_risk_general"),
    ("Article 14 — Design for human oversight", "title_iii_high_risk_general"),
    ("Article 15 — Accuracy, robustness, cybersecurity", "title_iii_high_risk_general"),
    ("Article 16 — General provider obligations + named contact person", "title_iii_high_risk_general"),
    ("Article 17 — Establish quality management system (QMS)", "title_iii_high_risk_general"),
    ("Article 43 — Undertake conformity assessment before placing on market", "title_iii_high_risk_general"),
    ("Article 47 — Sign EU declaration of conformity (10-year retention per Article 18)", "title_iii_high_risk_general"),
    ("Article 48 — Affix CE marking", "title_iii_high_risk_general"),
    ("Article 49 — Register in EU database (Article 71) for Annex III systems", "title_iii_high_risk_general"),
    ("Article 72 — Establish post-market monitoring system", "title_iii_high_risk_general"),
    ("Article 73 — Report serious incidents to market surveillance authority within 15 days (or 2 days for critical-infrastructure incidents)", "title_iii_high_risk_general"),
]

DEPLOYER_HIGH_RISK = [
    ("Article 26(1) — Use the AI system according to provider's instructions for use", "title_iii_high_risk_general"),
    ("Article 26(2) — Assign human oversight to natural persons with necessary competence + authority + support", "title_iii_high_risk_general"),
    ("Article 26(3) — Ensure input data is relevant + sufficiently representative", "title_iii_high_risk_general"),
    ("Article 26(4) — Monitor operation; cease use if it presents Article 79 risk", "title_iii_high_risk_general"),
    ("Article 26(5) — Maintain automatically generated logs (Article 12) for ≥ 6 months", "title_iii_high_risk_general"),
    ("Article 26(7) — Inform workers + their representatives before putting the system into use in workplace", "title_iii_high_risk_general"),
    ("Article 26(8) — Cooperate with national competent authorities + AI Office", "title_iii_high_risk_general"),
    ("Article 50 — Inform natural persons subject to AI-decisions (transparency)", "title_iii_high_risk_general"),
    ("Article 86 — Right to explanation of individual decision", "title_iii_high_risk_general"),
]

DEPLOYER_PUBLIC_SECTOR = [
    ("Article 27 — Conduct Fundamental Rights Impact Assessment (FRIA) before deploying", "title_iii_high_risk_general"),
]

DEPLOYER_LIMITED_RISK = [
    ("Article 50(1) — Inform natural persons they are interacting with an AI system", "article_50_transparency"),
    ("Article 50(4) — Disclose deepfakes (image, audio, video) as AI-generated; mark machine-readable", "article_50_transparency"),
]

IMPORTER = [
    ("Article 23 — Verify provider completed conformity assessment + has technical docs", "title_iii_high_risk_general"),
    ("Article 23(3) — Indicate name, contact, address on the AI system or accompanying docs", "title_iii_high_risk_general"),
]

DISTRIBUTOR = [
    ("Article 24 — Verify CE marking + documentation before making the system available", "title_iii_high_risk_general"),
]

AUTH_REP_NON_EU_PROVIDER = [
    ("Article 22 — Non-EU providers MUST appoint an authorized representative established in the EU", "title_iii_high_risk_general"),
    ("Article 22(3) — Representative keeps technical docs available + liable for provider obligations", "title_iii_high_risk_general"),
]

GPAI_ALL = [
    ("Article 53 — Maintain up-to-date technical documentation of GPAI model", "gpai_articles_51_55"),
    ("Article 53 — Provide information to downstream providers integrating the model", "gpai_articles_51_55"),
    ("Article 53(1)(c) — Establish policy to comply with EU copyright law", "gpai_articles_51_55"),
    ("Article 53(1)(d) — Publish detailed summary about training data", "gpai_articles_51_55"),
]

GPAI_SYSTEMIC_RISK = [
    ("Article 55 — Perform model evaluations including adversarial testing", "gpai_articles_51_55"),
    ("Article 55 — Assess + mitigate systemic risks", "gpai_articles_51_55"),
    ("Article 55 — Track + report serious incidents to AI Office", "gpai_articles_51_55"),
    ("Article 55 — Ensure cybersecurity protection of the model + physical infrastructure", "gpai_articles_51_55"),
]

UNIVERSAL = [
    ("Article 4 — Take measures to support AI literacy of staff (as replaced by 2026/1744; no guaranteed level)", "article_4_ai_literacy"),
    ("Article 5 — No prohibited AI practices", "article_5_prohibitions"),
    ("Article 5(1)(ba)/(bb) — No AI generating non-consensual intimate imagery of an identifiable person or CSAM (added by 2026/1744)", "article_5_new_prohibitions"),
]

PROVIDER_GENERATIVE_NEW = [
    ("Article 50(2) — Mark synthetic audio/image/video/text output in a machine-readable, detectable format", "article_50_transparency"),
]

PROVIDER_GENERATIVE_LEGACY = [
    ("Article 50(2) via Article 111(4) — Systems placed on the market before 2 Aug 2026: machine-readable marking of synthetic output", "article_50_2_legacy_grace"),
]


def _make_obs(items: List[tuple], role_label: str) -> List[Dict[str, Any]]:
    return [{"role": role_label, "obligation": ob, "deadline_phase": phase,
             "deadline_date": PHASE_DATES[phase]} for ob, phase in items]


def _role_obligations(role: Dict[str, Any]) -> List[Dict[str, Any]]:
    r_type = role.get("role")
    tier = role.get("systems_tier")
    if r_type == "provider" and tier == "high_risk":
        return _make_obs(PROVIDER_HIGH_RISK, "provider/high-risk")
    if r_type == "deployer" and tier == "high_risk":
        out = _make_obs(DEPLOYER_HIGH_RISK, "deployer/high-risk")
        if role.get("public_sector"):
            out += _make_obs(DEPLOYER_PUBLIC_SECTOR, "deployer/public-sector")
        return out
    if r_type == "deployer" and tier == "limited_risk":
        return _make_obs(DEPLOYER_LIMITED_RISK, "deployer/limited-risk")
    if r_type == "importer":
        return _make_obs(IMPORTER, "importer")
    if r_type == "distributor":
        return _make_obs(DISTRIBUTOR, "distributor")
    return []


def gather_obligations(payload: Dict[str, Any]) -> List[Dict[str, Any]]:
    obligations: List[Dict[str, Any]] = []
    obligations += _make_obs(UNIVERSAL, "any")

    roles = payload.get("roles", [])
    for role in roles:
        obligations += _role_obligations(role)

    if payload.get("establishment") == "non_eu":
        provider_role = any(r.get("role") == "provider" for r in roles)
        if provider_role:
            obligations += _make_obs(AUTH_REP_NON_EU_PROVIDER, "non-EU provider")

    if payload.get("deploys_gpai"):
        obligations += _make_obs(GPAI_ALL, "GPAI provider")
        if payload.get("gpai_systemic_risk"):
            obligations += _make_obs(GPAI_SYSTEMIC_RISK, "GPAI systemic risk")

    if payload.get("provides_generative_ai"):
        if payload.get("generative_on_market_before_2026_08_02"):
            obligations += _make_obs(PROVIDER_GENERATIVE_LEGACY, "generative provider")
        else:
            obligations += _make_obs(PROVIDER_GENERATIVE_NEW, "generative provider")

    obligations.sort(key=lambda x: (x["deadline_date"], x["role"]))
    return obligations


def analyze(payload: Dict[str, Any]) -> Dict[str, Any]:
    obs = gather_obligations(payload)
    by_phase: Dict[str, int] = {}
    by_role: Dict[str, int] = {}
    for o in obs:
        by_phase[o["deadline_phase"]] = by_phase.get(o["deadline_phase"], 0) + 1
        by_role[o["role"]] = by_role.get(o["role"], 0) + 1
    return {
        "organization": payload.get("organization"),
        "establishment": payload.get("establishment"),
        "total_obligations": len(obs),
        "by_phase": by_phase,
        "by_role": by_role,
        "obligations": obs,
    }


def render_text(r: Dict[str, Any], source: str) -> str:
    lines = []
    lines.append("=" * 72)
    lines.append("EU AI ACT — OBLIGATION MATRIX (deadline-sorted)")
    lines.append(f"Source: {source}")
    lines.append("=" * 72)
    lines.append("")
    lines.append(f"Organization: {r['organization']}")
    lines.append(f"Establishment: {r['establishment']}")
    lines.append(f"Total obligations: {r['total_obligations']}")
    lines.append("")
    lines.append("By deadline phase:")
    for phase, n in sorted(r["by_phase"].items(), key=lambda x: PHASE_DATES.get(x[0], "")):
        lines.append(f"  {PHASE_DATES.get(phase, '?')}  {phase:35s}  {n} obligations")
    lines.append("")
    lines.append("By role:")
    for role, n in sorted(r["by_role"].items()):
        lines.append(f"  {role:30s}  {n} obligations")
    lines.append("")
    lines.append("-" * 72)
    lines.append("FULL LIST (deadline order):")
    lines.append("")
    current_date = None
    for o in r["obligations"]:
        if o["deadline_date"] != current_date:
            current_date = o["deadline_date"]
            lines.append(f"  >> Deadline {current_date} — {o['deadline_phase']}")
        lines.append(f"     [{o['role']:25s}] {o['obligation']}")
    lines.append("")
    lines.append("-" * 72)
    lines.append("PHASING (Article 113, as amended by Regulation (EU) 2026/1744):")
    lines.append("  2025-02-02: Article 5 prohibitions + Article 4 AI literacy")
    lines.append("  2025-08-02: GPAI (Art. 51-55) + governance + penalties")
    lines.append("  2026-08-02: Article 50 transparency")
    lines.append("  2026-12-02: new Art. 5(1)(ba)/(bb) prohibitions; Art. 50(2) grace ends for legacy generative systems")
    lines.append("  2027-12-02: Annex III stand-alone high-risk")
    lines.append("  2028-08-02: Annex I sectoral (product-embedded) high-risk")
    return "\n".join(lines)


def main() -> int:
    parser = argparse.ArgumentParser(
        description="EU AI Act per-role obligation matrix with phasing deadlines.",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog=__doc__,
    )
    parser.add_argument("path", nargs="?", help="Path to roles JSON (uses embedded sample if omitted)")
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
        source = "<embedded sample: non-EU provider + deployer high-risk + GPAI>"

    result = analyze(payload)
    if args.output == "json":
        print(json.dumps({"source": source, **result}, indent=2))
    else:
        print(render_text(result, source))
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/ai_system_risk_classifier.py (inlined — save as ai_system_risk_classifier.py to run)

```python
#!/usr/bin/env python3
"""ai_system_risk_classifier.py — EU AI Act (2024/1689) risk-tier classifier.

Stdlib-only. Takes AI-system characteristics and classifies into one of:
  - prohibited (Article 5)
  - high-risk (Article 6 + Annex III, OR Article 6(1) + Annex I)
  - limited-risk transparency (Article 50)
  - minimal-risk (default)

Deterministic decision tree following the regulation's risk-based architecture
(Recital 26 + Articles 5, 6, 50). Article 6(3) carve-outs applied.

Input schema (JSON):
{
  "systems": [
    {
      "name": "Resume screening AI",
      "intended_purpose": "Filter and rank candidates for hiring",
      "users": "internal_hr",
      "data_processes_natural_persons": true,
      "annex_iii_category": "employment",
      "performs_profiling": true,
      "article_5_practice": null,
      "article_6_1_safety_component": false,
      "article_6_3_carveout_applies": false,
      "interacts_with_natural_persons_directly": false,
      "is_general_purpose_ai_model": false,
      "training_compute_flops": null
    }
  ]
}

Note on `article_5_practice`: this flag is the caller's legal pre-determination
that a listed Article 5 practice applies IN ITS PROHIBITED CONTEXT — the
classifier trusts it and does not re-derive it from the other fields. Context
matters: emotion recognition is prohibited under Article 5(1)(f) ONLY in
workplace and education settings (narrow safety/medical exceptions aside);
the same system in e.g. a retail setting is NOT prohibited — it is subject to
Article 50(3) transparency and possibly Annex III §1 (biometrics) high-risk rules.

Usage:
    python ai_system_risk_classifier.py                       # uses embedded 5-system sample
    python ai_system_risk_classifier.py path/to/systems.json
    python ai_system_risk_classifier.py systems.json --output json
"""

import argparse
import json
import sys
from typing import Any, Dict, List, Optional


SAMPLE: Dict[str, Any] = {
    "systems": [
        {
            # Article 5(1)(f) prohibits emotion recognition ONLY in WORKPLACE and
            # EDUCATION settings (with narrow safety/medical exceptions). The same
            # system aimed at RETAIL shoppers is NOT prohibited — it falls under
            # Article 50(3) transparency (limited-risk) and may be high-risk under
            # Annex III §1 (biometrics). This sample uses a genuine workplace
            # context so the prohibited tag is correct.
            "name": "Emotion recognition of employees in workplace CCTV",
            "intended_purpose": "Monitor employees' emotional state to score engagement",
            "users": "hr_managers",
            "data_processes_natural_persons": True,
            "annex_iii_category": None,
            "performs_profiling": False,
            "article_5_practice": "emotion_recognition_in_workplace_or_education",
            "article_6_1_safety_component": False,
            "article_6_3_carveout_applies": False,
            "interacts_with_natural_persons_directly": False,
            "is_general_purpose_ai_model": False,
            "training_compute_flops": None,
        },
        {
            "name": "CV-screening AI for job applications",
            "intended_purpose": "Filter and rank candidates for shortlist",
            "users": "internal_hr",
            "data_processes_natural_persons": True,
            "annex_iii_category": "employment",
            "performs_profiling": True,
            "article_5_practice": None,
            "article_6_1_safety_component": False,
            "article_6_3_carveout_applies": False,
            "interacts_with_natural_persons_directly": False,
            "is_general_purpose_ai_model": False,
            "training_compute_flops": None,
        },
        {
            "name": "Customer support chatbot",
            "intended_purpose": "Answer support questions; route to human agents",
            "users": "customers",
            "data_processes_natural_persons": True,
            "annex_iii_category": None,
            "performs_profiling": False,
            "article_5_practice": None,
            "article_6_1_safety_component": False,
            "article_6_3_carveout_applies": False,
            "interacts_with_natural_persons_directly": True,
            "is_general_purpose_ai_model": False,
            "training_compute_flops": None,
        },
        {
            "name": "Spam email filter",
            "intended_purpose": "Classify inbound email as spam or not",
            "users": "all_employees",
            "data_processes_natural_persons": False,
            "annex_iii_category": None,
            "performs_profiling": False,
            "article_5_practice": None,
            "article_6_1_safety_component": False,
            "article_6_3_carveout_applies": False,
            "interacts_with_natural_persons_directly": False,
            "is_general_purpose_ai_model": False,
            "training_compute_flops": None,
        },
        {
            "name": "Foundation model deployed via API",
            "intended_purpose": "General-purpose text generation",
            "users": "developers",
            "data_processes_natural_persons": True,
            "annex_iii_category": None,
            "performs_profiling": False,
            "article_5_practice": None,
            "article_6_1_safety_component": False,
            "article_6_3_carveout_applies": False,
            "interacts_with_natural_persons_directly": False,
            "is_general_purpose_ai_model": True,
            "training_compute_flops": 5e25,
        },
    ]
}


# Article 5 prohibited practices (per the binding regulation text)
ARTICLE_5_PRACTICES = {
    "subliminal_manipulation": "Article 5(1)(a) — Subliminal techniques beyond awareness causing harm",
    "exploitation_of_vulnerabilities": "Article 5(1)(b) — Exploiting vulnerabilities of age/disability/socioeconomic situation",
    "social_scoring": "Article 5(1)(c) — Social scoring by public authorities causing detrimental treatment",
    "predictive_policing_individual": "Article 5(1)(d) — Predictive policing based solely on profiling",
    "untargeted_facial_scraping": "Article 5(1)(e) — Untargeted scraping of facial images for facial recognition databases",
    "emotion_recognition_in_workplace_or_education": "Article 5(1)(f) — Emotion recognition in workplace and educational institutions",
    "biometric_categorisation_sensitive": "Article 5(1)(g) — Biometric categorisation by sensitive attributes",
    "real_time_remote_biometric_id_public_law_enforcement": "Article 5(1)(h) — Real-time remote biometric ID in publicly accessible spaces for law enforcement",
    # Added by Regulation (EU) 2026/1744; apply from 2 Dec 2026. Article 5(1a):
    # a provider is caught when the generation is the intended purpose or a
    # reasonably foreseeable, reproducible outcome without adequate safeguards.
    "non_consensual_intimate_imagery": "Article 5(1)(ba) — Generating realistic intimate imagery of an identifiable person without explicit consent (from 2 Dec 2026)",
    "child_sexual_abuse_material": "Article 5(1)(bb) — Generating child sexual abuse material per Directive 2011/93/EU (from 2 Dec 2026)",
}

NEW_ARTICLE_5_PRACTICES = {"non_consensual_intimate_imagery", "child_sexual_abuse_material"}

# Annex III high-risk categories (the 8 — Article 6(2))
ANNEX_III_CATEGORIES = {
    "biometrics": "Annex III §1 — Biometrics including biometric ID and categorisation",
    "critical_infrastructure": "Annex III §2 — Critical infrastructure (safety components)",
    "education": "Annex III §3 — Education and vocational training",
    "employment": "Annex III §4 — Employment, workers management, self-employment access",
    "essential_services": "Annex III §5 — Access to essential private/public services and benefits (including credit scoring, emergency dispatch, insurance pricing)",
    "law_enforcement": "Annex III §6 — Law enforcement",
    "migration_asylum": "Annex III §7 — Migration, asylum, border control",
    "justice_democratic_processes": "Annex III §8 — Administration of justice and democratic processes",
}


def classify(system: Dict[str, Any]) -> Dict[str, Any]:
    """Deterministic classification per Articles 5, 6, 50 + Annex III."""
    name = system.get("name", "<unnamed>")
    article_5 = system.get("article_5_practice")
    annex_iii = system.get("annex_iii_category")
    safety_component = system.get("article_6_1_safety_component", False)
    carveout = system.get("article_6_3_carveout_applies", False)
    profiling = system.get("performs_profiling", False)
    interacts = system.get("interacts_with_natural_persons_directly", False)
    is_gpai = system.get("is_general_purpose_ai_model", False)
    flops = system.get("training_compute_flops")

    # Step 1: Article 5 prohibitions (binary, no carve-out)
    if article_5 and article_5 in ARTICLE_5_PRACTICES:
        return {
            "name": name,
            "tier": "prohibited",
            "primary_citation": ARTICLE_5_PRACTICES[article_5],
            "rationale": ("Listed Article 5 practice added by Regulation (EU) 2026/1744. Prohibited from 2026-12-02: "
                          "withdraw it or put adequate safeguards in place (Article 5(1a)) before then (penalty up to EUR 35M / 7% turnover)."
                          if article_5 in NEW_ARTICLE_5_PRACTICES else
                          "Listed Article 5 practice. Cannot be placed on EU market or used (penalty up to EUR 35M / 7% turnover)."),
            "applies_from": "2026-12-02" if article_5 in NEW_ARTICLE_5_PRACTICES else "2025-02-02",
            "is_gpai": is_gpai,
            "gpai_systemic_risk": False,
        }

    # Step 2: Article 6(1) — safety component of regulated product per Annex I
    if safety_component:
        return {
            "name": name,
            "tier": "high_risk",
            "primary_citation": "Article 6(1) — Safety component of Annex I product",
            "rationale": "Safety component subject to third-party conformity assessment under sectoral law (Annex I).",
            "is_gpai": is_gpai,
            "gpai_systemic_risk": False,
        }

    # Step 3: Article 6(2) + Annex III — high-risk by category
    if annex_iii and annex_iii in ANNEX_III_CATEGORIES:
        # Article 6(3) carve-out check
        if carveout and not profiling:
            # Carve-out applies AND no profiling — drops to limited or minimal
            tier = "limited_risk" if interacts else "minimal_risk"
            return {
                "name": name,
                "tier": tier,
                "primary_citation": "Article 6(3) carve-out from Annex III — narrow procedural task / preparatory / human-result improvement",
                "rationale": "Annex III category triggered but Article 6(3) carve-out applies and no profiling.",
                "is_gpai": is_gpai,
                "gpai_systemic_risk": False,
            }
        if carveout and profiling:
            # Profiling overrides carve-out — Article 6(3) last sentence
            return {
                "name": name,
                "tier": "high_risk",
                "primary_citation": f"Article 6(2) + {ANNEX_III_CATEGORIES[annex_iii]}",
                "rationale": "Carve-out claimed but profiling of natural persons keeps it high-risk per Article 6(3) last sentence.",
                "is_gpai": is_gpai,
                "gpai_systemic_risk": False,
            }
        return {
            "name": name,
            "tier": "high_risk",
            "primary_citation": f"Article 6(2) + {ANNEX_III_CATEGORIES[annex_iii]}",
            "rationale": "Falls in Annex III high-risk category; no Article 6(3) carve-out applied.",
            "is_gpai": is_gpai,
            "gpai_systemic_risk": False,
        }

    # Step 4: Article 50 transparency (limited-risk)
    if interacts:
        return {
            "name": name,
            "tier": "limited_risk",
            "primary_citation": "Article 50(1) — Transparency for AI systems interacting with natural persons",
            "rationale": "Direct interaction with natural persons requires disclosure that they are interacting with AI.",
            "is_gpai": is_gpai,
            "gpai_systemic_risk": _gpai_systemic_risk(is_gpai, flops),
        }

    # Step 5: Default — minimal-risk
    return {
        "name": name,
        "tier": "minimal_risk",
        "primary_citation": "No Article 5, Annex III, or Article 50 trigger",
        "rationale": "Minimal-risk default. No obligations under the Act (Article 95 voluntary codes of conduct only).",
        "is_gpai": is_gpai,
        "gpai_systemic_risk": _gpai_systemic_risk(is_gpai, flops),
    }


def _gpai_systemic_risk(is_gpai: bool, flops: Optional[float]) -> bool:
    """Article 51 — systemic-risk GPAI threshold: training compute ≥ 10^25 FLOPs."""
    if not is_gpai or flops is None:
        return False
    return flops >= 1e25


def annotate_all(payload: Dict[str, Any]) -> Dict[str, Any]:
    classified = [classify(s) for s in payload.get("systems", [])]
    tier_counts: Dict[str, int] = {}
    for c in classified:
        tier_counts[c["tier"]] = tier_counts.get(c["tier"], 0) + 1
    gpai_systems = [c["name"] for c in classified if c["is_gpai"]]
    systemic_risk = [c["name"] for c in classified if c["gpai_systemic_risk"]]
    return {
        "total_systems": len(classified),
        "by_tier": tier_counts,
        "gpai_systems": gpai_systems,
        "gpai_systemic_risk_systems": systemic_risk,
        "systems": classified,
    }


def render_text(r: Dict[str, Any], source: str) -> str:
    lines = []
    lines.append("=" * 72)
    lines.append("EU AI ACT (Reg. 2024/1689) — RISK CLASSIFICATION")
    lines.append(f"Source: {source}")
    lines.append("=" * 72)
    lines.append("")
    lines.append(f"Total systems: {r['total_systems']}")
    lines.append(f"By tier: {r['by_tier']}")
    if r["gpai_systems"]:
        lines.append(f"GPAI systems: {', '.join(r['gpai_systems'])}")
    if r["gpai_systemic_risk_systems"]:
        lines.append(f"GPAI with systemic risk (Article 51): {', '.join(r['gpai_systemic_risk_systems'])}")
    lines.append("")
    lines.append("-" * 72)

    for s in r["systems"]:
        tier_label = s["tier"].replace("_", "-").upper()
        gpai_flag = "  [GPAI]" if s["is_gpai"] else ""
        sysrisk_flag = "  [SYSTEMIC RISK]" if s["gpai_systemic_risk"] else ""
        lines.append(f"  {s['name']}{gpai_flag}{sysrisk_flag}")
        lines.append(f"      Tier: {tier_label}")
        lines.append(f"      Citation: {s['primary_citation']}")
        lines.append(f"      Rationale: {s['rationale']}")
        lines.append("")

    lines.append("-" * 72)
    lines.append("DECISION ORDER: Article 5 prohibitions → Article 6(1) Annex I → Article 6(2) Annex III")
    lines.append("                → Article 6(3) carve-outs (overridden by profiling) → Article 50 transparency → minimal-risk default")
    return "\n".join(lines)


def main() -> int:
    parser = argparse.ArgumentParser(
        description="EU AI Act risk tier classifier per Articles 5/6/50 + Annex III.",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog=__doc__,
    )
    parser.add_argument("path", nargs="?", help="Path to systems JSON (uses embedded sample if omitted)")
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
        source = "<embedded sample: 5 systems across all 4 tiers + 1 GPAI>"

    result = annotate_all(payload)
    if args.output == "json":
        print(json.dumps({"source": source, **result}, indent=2))
    else:
        print(render_text(result, source))
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/conformity_assessment_planner.py (inlined — save as conformity_assessment_planner.py to run)

```python
#!/usr/bin/env python3
"""conformity_assessment_planner.py — EU AI Act Article 43 conformity routing + Annex IV checklist.

Stdlib-only. For a high-risk AI system, selects the conformity assessment Module
(A internal control vs H full QMS + notified body) per Article 43 and produces the
Annex IV technical documentation checklist.

Decision rule (Article 43):
  - Biometrics (Annex III §1), Article 43(1): where harmonised standards
    (Article 40) or common specifications (Article 41) are applied in full, the
    provider chooses Annex VI internal control (Module A) or Annex VII notified
    body (Module H); where they do not exist, are not applied or only partly
    applied, or a standard was published with a restriction → Annex VII (Module H)
  - Annex III points 2-8, Article 43(2): Annex VI internal control only; no
    notified body is involved
  - Annex I products (safety components) → follow sectoral law's existing procedure

Input schema (JSON):
{
  "system_name": "CV-screening AI",
  "annex_iii_category": "employment",
  "applies_harmonised_standards": true,
  "harmonised_standards_referenced": ["EN ISO/IEC 42001", "EN ISO/IEC 23894"],
  "annex_i_product": false,
  "annex_i_sectoral_law": null,
  "existing_iso_42001_certification": false,
  "existing_iso_27001_certification": true
}

Usage:
    python conformity_assessment_planner.py                  # embedded sample
    python conformity_assessment_planner.py path/to/system.json
    python conformity_assessment_planner.py system.json --output json
"""

import argparse
import json
import sys
from typing import Any, Dict, List


SAMPLE: Dict[str, Any] = {
    "system_name": "CV-screening AI for hiring",
    "annex_iii_category": "employment",
    "applies_harmonised_standards": True,
    "harmonised_standards_referenced": ["EN ISO/IEC 42001", "EN ISO/IEC 23894"],
    "annex_i_product": False,
    "annex_i_sectoral_law": None,
    "existing_iso_42001_certification": False,
    "existing_iso_27001_certification": True,
}


# Annex IV — Technical Documentation requirements (per Article 11(1))
ANNEX_IV_ITEMS = [
    {
        "id": "iv.1",
        "title": "General description of the AI system",
        "subitems": [
            "intended purpose",
            "name & version of provider",
            "system architecture overview",
            "instructions for use (Article 13)",
        ],
        "reusable_from": "ISO 42001 SKILL scope statement; ISO 27001 system documentation",
    },
    {
        "id": "iv.2",
        "title": "Detailed description of system elements",
        "subitems": [
            "methods used (ML, rule-based, etc.)",
            "training, validation, test datasets (provenance + quality + bias mitigation per Article 10)",
            "human oversight measures (Article 14)",
            "key design choices including assumptions",
            "computational resources used",
        ],
        "reusable_from": "ISO 42001 A.6 lifecycle documentation; ISO 42001 A.7 data evidence; model cards",
    },
    {
        "id": "iv.3",
        "title": "Information about monitoring, functioning, control",
        "subitems": [
            "performance metrics & expected accuracy",
            "logging capabilities (Article 12)",
            "input data specifications",
            "human-in-the-loop and oversight (Article 14)",
        ],
        "reusable_from": "ISO 42001 A.9.3 monitoring; ISO 42001 A.9.4 logging",
    },
    {
        "id": "iv.4",
        "title": "Description of risk management system",
        "subitems": [
            "Article 9 risk management process",
            "identified risks + mitigation measures",
            "residual risk acceptance",
            "testing methodology",
        ],
        "reusable_from": "ISO 42001 Clause 6.1 + Annex A.5 + Annex A.6.2.4; ISO 23894 process",
    },
    {
        "id": "iv.5",
        "title": "Description of changes to the system after placing on market",
        "subitems": [
            "change-management procedure",
            "version control of model + data",
            "re-evaluation triggers (concept drift, fine-tuning)",
        ],
        "reusable_from": "ISO 27001 A.8.32 change management; ISO 42001 A.6.2.5 deployment",
    },
    {
        "id": "iv.6",
        "title": "List of harmonised standards applied",
        "subitems": [
            "presumption of conformity per Article 40",
            "alternative solutions documented where standards not applied",
        ],
        "reusable_from": "Standards register",
    },
    {
        "id": "iv.7",
        "title": "EU declaration of conformity",
        "subitems": [
            "Article 47 — provider declares conformity, signed by authorized signatory",
            "kept for 10 years post-market (Article 18)",
        ],
        "reusable_from": "Template only — signed at end of process",
    },
    {
        "id": "iv.8",
        "title": "Post-market monitoring system",
        "subitems": [
            "Article 72 — proactive collection of performance + incident data",
            "serious incident reporting procedure (Article 73)",
            "feedback loop into risk management (Article 9)",
        ],
        "reusable_from": "ISO 42001 A.9.3 monitoring + ISO 13485 post-market surveillance pattern",
    },
]


def select_module(payload: Dict[str, Any]) -> Dict[str, Any]:
    """Select conformity assessment Module per Article 43."""
    annex_iii = payload.get("annex_iii_category")
    applies_standards = payload.get("applies_harmonised_standards", False)
    annex_i = payload.get("annex_i_product", False)
    sectoral_law = payload.get("annex_i_sectoral_law")

    if annex_i and sectoral_law:
        return {
            "module": "sectoral",
            "citation": "Article 43(3) — Annex I product follows existing sectoral conformity procedure",
            "notified_body_required": "depends_on_sectoral_law",
            "rationale": f"Follow {sectoral_law} existing procedure; AI Act layered on top.",
        }

    if annex_iii == "biometrics" and applies_standards:
        return {
            "module": "A_or_H",
            "citation": "Article 43(1) — provider opts for Annex VI or Annex VII",
            "notified_body_required": "provider_choice",
            "rationale": "Biometrics under Annex III §1 with harmonised standards or common specifications "
                         "applied in full: the provider may choose internal control (Annex VI) or a notified "
                         "body (Annex VII). If any standard was applied only in part, or was published with a "
                         "restriction, Annex VII applies instead.",
        }

    if annex_iii == "biometrics":
        return {
            "module": "H",
            "citation": "Article 43(1) second subparagraph + Annex VII — Full QMS + Notified Body",
            "notified_body_required": "yes",
            "rationale": "Biometrics under Annex III §1 without harmonised standards or common specifications "
                         "applied (or applied only in part) must follow Annex VII with a notified body.",
        }

    if annex_iii and applies_standards:
        return {
            "module": "A",
            "citation": "Article 43(2) + Annex VI — Internal control with presumption of conformity",
            "notified_body_required": "no",
            "rationale": "Annex III system applying harmonised standards (Article 40) may use internal control.",
        }

    if annex_iii and not applies_standards:
        return {
            "module": "A_with_caveats",
            "citation": "Article 43(2) + Annex VI — Internal control without harmonised standards",
            "notified_body_required": "no",
            "rationale": "Article 43(2) provides internal control only for Annex III points 2-8 (no notified-body route), "
                         "but without harmonised standards there is no presumption of conformity; document alternative "
                         "compliance evidence in full.",
        }

    return {
        "module": "not_applicable",
        "citation": "System not classified as high-risk; conformity assessment not required",
        "notified_body_required": "no",
        "rationale": "Re-run ai_system_risk_classifier.py to confirm tier.",
    }


def reuse_summary(payload: Dict[str, Any]) -> List[str]:
    """What evidence can be reused from existing certifications."""
    notes = []
    if payload.get("existing_iso_42001_certification"):
        notes.append("ISO 42001 certification: reuse AIMS Clause 6.1 risk evidence (Annex IV item 4)")
        notes.append("ISO 42001 certification: reuse Annex A.6 lifecycle evidence (Annex IV items 1-3)")
        notes.append("ISO 42001 certification: reuse Annex A.9 monitoring evidence (Annex IV item 8)")
    if payload.get("existing_iso_27001_certification"):
        notes.append("ISO 27001 certification: reuse cybersecurity evidence for Article 15 cybersecurity requirement")
        notes.append("ISO 27001 certification: reuse A.5.19 supplier mgmt for Article 25 value-chain responsibilities")
        notes.append("ISO 27001 certification: reuse A.8.15 logging for Annex IV item 3 logging")
    if not notes:
        notes.append("No prior certifications declared; build all Annex IV evidence from scratch")
    return notes


def plan(payload: Dict[str, Any]) -> Dict[str, Any]:
    module = select_module(payload)
    return {
        "system_name": payload.get("system_name"),
        "annex_iii_category": payload.get("annex_iii_category"),
        "conformity_assessment": module,
        "annex_iv_checklist": ANNEX_IV_ITEMS,
        "reuse_from_existing_certifications": reuse_summary(payload),
        "next_steps": _next_steps(module["module"]),
    }


def _next_steps(module: str) -> List[str]:
    base = [
        "Assemble Annex IV pack per the checklist (see Article 11 + Annex IV).",
        "Conduct Article 9 risk management lifecycle (input to Annex IV item 4).",
        "Implement Article 12 logging capabilities (input to Annex IV item 3).",
        "Implement Article 14 human-oversight measures (input to Annex IV items 2-3).",
        "Stand up Article 72 post-market monitoring (input to Annex IV item 8).",
    ]
    if module == "H":
        base.append("Engage notified body for Module H assessment (Annex VII).")
        base.append("Operate full QMS per Article 17 — pair with ISO 42001 AIMS for cross-reuse.")
    elif module == "A":
        base.append("Verify each harmonised standard referenced is on Article 40 list at decision date.")
        base.append("Sign EU declaration of conformity (Article 47) AFTER assembling Annex IV pack.")
        base.append("Affix CE marking (Article 48).")
        base.append("Register in EU database (Article 71) before placing on market.")
    elif module == "A_or_H":
        base.append("Decide Annex VI (internal control) vs Annex VII (notified body) and record the reason (Article 43(1)).")
        base.append("Confirm every harmonised standard or common specification was applied in full; partial application or a restricted standard forces Annex VII.")
        base.append("Either route: sign EU declaration of conformity (Article 47), affix CE marking (Article 48), register (Article 49).")
    elif module == "A_with_caveats":
        base.append("Document equivalent alternative evidence for each requirement without a harmonised standard.")
        base.append("Track harmonised standards and common specifications as they are published; applying them restores the presumption of conformity (Articles 40-41).")
    return base


def render_text(p: Dict[str, Any], source: str) -> str:
    lines = []
    lines.append("=" * 72)
    lines.append("EU AI ACT — CONFORMITY ASSESSMENT PLAN")
    lines.append(f"Source: {source}")
    lines.append("=" * 72)
    lines.append("")
    lines.append(f"System: {p['system_name']}")
    lines.append(f"Annex III category: {p['annex_iii_category']}")
    lines.append("")
    c = p["conformity_assessment"]
    lines.append(f"Conformity Module: {c['module']}")
    lines.append(f"Citation: {c['citation']}")
    lines.append(f"Notified body required: {c['notified_body_required']}")
    lines.append(f"Rationale: {c['rationale']}")
    lines.append("")
    lines.append("-" * 72)
    lines.append("ANNEX IV TECHNICAL DOCUMENTATION CHECKLIST (8 items):")
    lines.append("")

    for item in p["annex_iv_checklist"]:
        lines.append(f"  [{item['id']}] {item['title']}")
        for sub in item["subitems"]:
            lines.append(f"        - {sub}")
        lines.append(f"        Reusable: {item['reusable_from']}")
        lines.append("")

    lines.append("-" * 72)
    lines.append("REUSE FROM EXISTING CERTIFICATIONS:")
    for note in p["reuse_from_existing_certifications"]:
        lines.append(f"  - {note}")
    lines.append("")

    lines.append("-" * 72)
    lines.append("NEXT STEPS:")
    for step in p["next_steps"]:
        lines.append(f"  - {step}")
    return "\n".join(lines)


def main() -> int:
    parser = argparse.ArgumentParser(
        description="EU AI Act Article 43 conformity routing + Annex IV technical documentation checklist.",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog=__doc__,
    )
    parser.add_argument("path", nargs="?", help="Path to system JSON (uses embedded sample if omitted)")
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
        source = "<embedded sample: CV-screening AI, harmonised standards applied>"

    result = plan(payload)
    if args.output == "json":
        print(json.dumps({"source": source, **result}, indent=2))
    else:
        print(render_text(result, source))
    return 0


if __name__ == "__main__":
    sys.exit(main())
```
