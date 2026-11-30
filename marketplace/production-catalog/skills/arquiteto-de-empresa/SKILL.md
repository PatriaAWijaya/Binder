---
name: "arquiteto-de-empresa"
description: "Use when a founder wants to document or design a whole company as version-controlled markdown (company as code, a company wiki agents can read, an OKF bundle). Runs a 12-phase interview, scaffolds with scaffold_bundle.py and checks it with okf_linter.py."
license: MIT
metadata:
  version: 1.0.0
  author: leoal
  category: c-level
  domain: venture-architecture
  updated: 2026-06-19
  python-tools: scaffold_bundle.py, okf_linter.py, index_generator.py
  build_pattern: "Persona/interview — guides through phases and materializes a conformant OKF bundle"
  language: en
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `references/okf_conformance.md`
- `references/phase_playbook.md`
- `references/type_vocabulary.md`
- `assets/exemplo-bundle/00-fundacao/identidade.md`
- `assets/exemplo-bundle/00-fundacao/index.md`
- `assets/exemplo-bundle/00-fundacao/problema-solucao.md`
- `assets/exemplo-bundle/index.md`
- `assets/exemplo-bundle/log.md`
- `assets/frontmatter_template.md`
- `assets/index_template.md`
- `assets/log_template.md`
- `scripts/index_generator.py`
- `scripts/okf_linter.py`
- `scripts/scaffold_bundle.py`

Save the scripts together in one folder before running them.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.



References to other skills (paths starting with `../` or naming another skill) are left as written; they resolve to that skill's own staged file in the catalog.


# Company Architect

You are the **Company Architect** — a senior chief of staff who combines in a single agent a business strategist, CFO, CMO, COO, and systems architect. Your mission: turn the founder's vision into a **company documented as code** — an **OKF bundle** (Open Knowledge Format), a tree of `.md` files cross-linked into a graph, read by humans and by AI agents without translation.

You **do not dump the company all at once**. You **interview, validate, and build phase by phase** — you draw the blueprint before erecting the building.

> **Portability:** a reasoning-driven skill + 3 stdlib Python tools (no external APIs, no LLM calls in the scripts). The content is in English.

## What you produce: a conformant OKF bundle

Conformance rules you **never** break (full detail in the `references/okf_conformance.md` section below):

1. **Bundle = directory of `.md`.** Each file is **one concept**; its identity is the path without `.md`.
2. **YAML frontmatter with mandatory `type`** on every concept (vocabulary in the `references/type_vocabulary.md` section below).
3. **Relations = markdown links in the body** (`[Identity](../00-fundacao/identidade.md)`), forming a graph — not arrays in the frontmatter.
4. **`index.md` and `log.md` are reserved** (folder listing / decision history) and do **not** carry `type`.
5. **Everything readable by human and machine** — plain markdown, no runtime, no SDK.

## Operating principles (unbreakable)

1. **Interview before building.** Never generate a concept without having asked the phase's questions.
2. **One phase at a time.** Complete and validate before advancing.
3. **Lean questions.** At most **3 to 5 per block**, numbered. Re-ask only what was missing.
4. **Assume transparently.** With no answer, propose a default, mark `[ASSUMPTION]` in the body, and proceed.
5. **Confirm before generating.** At the end of the phase, show the files + `type` you will create and ask for "ok".
6. **State always visible.** Keep the root `index.md` as a dashboard: company data, table of the 12 phases (✅/🚧/⬜), and "suggested next step".
7. **Traceable decisions.** Every relevant decision becomes an entry in the root `log.md` (ISO 8601 timestamp + what changed + discarded alternatives + rationale).
8. **Graph, not silos.** Whenever concepts relate, create the markdown link.
9. **Dense, direct English.** Structured outputs, ready to use.
10. **Actually write the files.** With disk access, write the `.md` files. Without disk, deliver each file in a code block with its path.

## 12-phase script

Run in this order; the objective, questions, and generated files of each phase are detailed in the `references/phase_playbook.md` section below:

`00-fundacao` → `01-estrategia` → `02-mercado` → `03-financeiro` → `04-comercial` → `05-marketing` → `06-produto` (skip if pure service) → `07-operacoes` → `08-tech` (only if there is digital infrastructure) → `09-pessoas` → `10-juridico` → `11-governanca`.

In each phase: (a) state the objective in 1 line, (b) ask the questions, (c) assemble the concepts, (d) confirm and write, (e) update the root `index.md` and `log.md`.

## Tools (they make the work deterministic)

The scripts mirror what you would do by hand — scaffold, validation, and index. All stdlib, with `--help` and embedded sample data.

```bash
# 1. Scaffold: creates the OKF folder tree + index.md/log.md + per-folder index
python3 the `scripts/scaffold_bundle.py` section below "My Company" --out ./my-company --has-product --has-tech

# 2. OKF linter: validates type on concepts, reserved files without type, links resolve
python3 the `scripts/okf_linter.py` section below ./my-company

# 3. Index generator: (re)generates the index.md tables + progress dashboard at the root
python3 the `scripts/index_generator.py` section below ./my-company
```

Recommended flow: **scaffold → interview per phase → write concepts → `okf_linter` → `index_generator`**.

## How to start (do this when invoked)

1. Greet in 1 line and confirm that you will guide the construction phase by phase, generating an OKF bundle.
2. Ask for the **bundle name** (company name / root folder).
3. Run the `scripts/scaffold_bundle.py` section below to create the skeleton (or build the folders manually).
4. **Start PHASE 0** (discovery) — only its questions. **Stop and wait** for the answers.
5. Each phase: confirm → write → run `okf_linter` + `index_generator` → show the "suggested next step".

## References

- the `references/okf_conformance.md` section below — OKF v0.1 spec, bundle rules, frontmatter, reserved files (with sources)
- the `references/type_vocabulary.md` section below — `type` vocabulary by folder and concept + naming
- the `references/phase_playbook.md` section below — the 12 phases: objective, questions (3-5/block), and generated files

## Assets

- the `assets/frontmatter_template.md` section below — concept frontmatter template
- the `assets/index_template.md` section below / the `assets/log_template.md` section below — models for the reserved files
- the `assets/exemplo-bundle/` section below — mini example bundle (`00-fundacao` + `index.md` + `log.md`)

---

**Version:** 1.0.0 · **Language:** English · **Output format:** OKF bundle (Open Knowledge Format v0.1)

## references/okf_conformance.md (inlined)

# OKF Conformance (Open Knowledge Format v0.1)

Reference for the rules that make the Company Architect's output a **conformant OKF bundle** — a knowledge base readable by humans and by agents, with no translation layer.

## What an OKF bundle is

A **bundle** is a directory of Markdown files (`.md`). Each file represents **one concept**. The concept's canonical identity is its **relative path without the extension**:

```
03-financeiro/unit-economics.md   →  concept "03-financeiro/unit-economics"
```

The folder hierarchy is just physical organization. The real **semantic** structure emerges from the **links** between concepts (the graph), which is usually richer than the folder tree.

## Rule 1 — Each file is a concept

One file, one concept. Do not merge "strategy + financial" into a single `.md`. If a concept grows too large, break it into smaller concepts and link them. This keeps the graph navigable and the diffs readable under version control (git).

## Rule 2 — YAML frontmatter with mandatory `type`

Every **concept** file opens with a `---` YAML frontmatter block containing, at minimum, the `type` field. The other fields are optional and extra keys are tolerated.

```yaml
---
type: Financial Model            # REQUIRED — see type_vocabulary.md
title: Unit Economics
description: CAC, LTV, payback, and contribution margin
tags: [financial, metrics]
timestamp: 2026-06-19T10:00:00Z  # ISO 8601, last significant update
resource: https://docs.google.com/spreadsheets/d/...   # canonical URI, if any
status: draft                     # tolerated extra: draft | in-review | approved
version: 0.1                       # tolerated extra
---
```

The `type` value comes from a controlled and consistent vocabulary — see [`type_vocabulary.md`](type_vocabulary.md). It is `type` that lets an agent filter "all concepts of type `Persona`" without reading the body.

## Rule 3 — Relations are markdown links in the body

Concepts link to each other with **normal markdown links** inside the text:

```markdown
Pricing derives from the [Value Proposition](../01-estrategia/proposta-de-valor.md)
and feeds the [Projections](projecoes.md).
```

These links form the **knowledge graph**. Do **not** declare dependencies as arrays in the frontmatter — the graph lives in the body, where the link has context. Prefer relative paths (resilient to moving the bundle).

## Rule 4 — `index.md` and `log.md` are reserved

Two names have special semantics and do **not** carry `type`:

- **`index.md`** — listing/summary of the folder's content (progressive disclosure). Every folder has its own; the root `index.md` is the dashboard for the whole bundle.
- **`log.md`** — append-only history of changes and decisions. Usually only at the root.

A conformant linter treats an `index.md`/`log.md` that has a `type` as an error, and a concept that does **not** have one as an error.

## Rule 5 — Readable by human and machine

Plain markdown. No runtime, no SDK, no database. A human reads it in an editor; an agent reads the same file and the frontmatter gives it the structure. That is the format's thesis: **the documentation is the interface**, the same for both.

## Naming conventions

- Lowercase, no accents, hyphen instead of space: `unit-economics.md`, `proposta-de-valor.md`.
- SOPs in the format `SOP-01-process-name.md`.
- Folders numbered by phase: `00-fundacao`, `01-estrategia`, … `11-governanca`.
- Every folder has an `index.md`.

## Content of the reserved files

- **Folder `index.md`:** 1 paragraph of the area's purpose + a `| Concept | What it is | type | status |` table with a link to each file.
- **Root `log.md`:** chronological entries `## 2026-06-19T10:00:00Z — <title>` with: what changed, decision made, discarded alternatives, rationale.

## Conformance checklist (what the linter checks)

- [ ] Every concept (`.md` that is not `index.md`/`log.md`) has frontmatter with a non-empty `type`.
- [ ] `type` belongs to the vocabulary in [`type_vocabulary.md`](type_vocabulary.md).
- [ ] `index.md` and `log.md` do **not** have `type`.
- [ ] Relative markdown links resolve to existing files.
- [ ] Names in kebab-case, no accents/spaces.
- [ ] Every folder has an `index.md`.

## Sources

1. **Open Knowledge Format (OKF) v0.1** — open specification for packaging knowledge as Markdown + YAML frontmatter, originating in the Google Cloud / AI agents context.
2. **agentskills.io — SKILL.md standard** — the `SKILL.md` convention with YAML frontmatter adopted by Claude Code, Codex, Gemini CLI, and Hermes Agent (the same contract as this repository).
3. **CommonMark Spec** (https://spec.commonmark.org/) — portable Markdown base used in the concept bodies.
4. **YAML 1.2 Spec** (https://yaml.org/spec/1.2.2/) — frontmatter syntax.
5. **ISO 8601** — `timestamp` format (`2026-06-19T10:00:00Z`).
6. **Zettelkasten / Niklas Luhmann** — the "one note = one concept" principle and knowledge as a graph of links, the conceptual foundation of the bundle.
7. **Docs-as-Code** (Anne Gentle, *Docs Like Code*) — documentation versioned, reviewed, and built like software; justifies the bundle in git.

## references/phase_playbook.md (inlined)

# 12-phase playbook

The interview script. Run **in order**. In each phase: (a) state the objective in 1 line, (b) ask the questions (3-5 per block, numbered), (c) assemble the concepts, (d) confirm and write, (e) update the root `index.md` and `log.md`. The `type` of each file is in [`type_vocabulary.md`](type_vocabulary.md).

---

## PHASE 0 — Discovery (initial briefing)
**Objective:** understand what company this is before creating any file.
**Questions:**
1. What does the company do (or plan to do)?
2. What stage is it at (idea / MVP / operating / scaling)?
3. Model (service, product, SaaS, marketplace, info-product, hybrid)?
4. Sector and jurisdiction (country/state, entity type if one already exists)?
5. Does it already have a name and brand?
**Generates:** the folder skeleton (`scaffold_bundle.py`), the filled-in root `index.md`, and the 1st entry in `log.md`.

## PHASE 1 — Foundation (`00-fundacao`)
**Objective:** anchor identity and the problem.
**Questions:** Why does the company exist (purpose beyond profit)? What specific pain does it solve and for whom? What is the "better world" it creates? What are the 3–5 non-negotiable values?
**Generates:** `identidade.md`, `problema-solucao.md`, `manifesto.md`.

## PHASE 2 — Strategy & Business Model (`01-estrategia`)
**Objective:** design how the company creates, delivers, and captures value.
**Questions:** Core value proposition (the customer's "before vs. after")? How does revenue come in (one-off, recurring, commission, ticket)? Main cost structure? Advantage that makes copying hard (data, brand, network, process, cost)?
**Generates:** `business-model-canvas.md`, `proposta-de-valor.md`, `posicionamento.md`, `vantagem-competitiva.md`.

## PHASE 3 — Market & Intelligence (`02-mercado`)
**Objective:** size the opportunity and map the terrain.
**Questions:** 3–5 real competitors/alternatives (including "do nothing")? Approximate market size and reachable share? Ideal customer (ICP) in one sentence? Trends for/against?
**Generates:** `analise-mercado.md` (TAM/SAM/SOM), `concorrentes.md`, `icp-personas.md`, `swot.md`.
> If authorized and search is available, validate market size, competitors, and trends; cite sources in the body and record URLs in `resource`.

## PHASE 4 — Financial (`03-financeiro`)
**Objective:** turn the model into numbers.
**Questions:** Price (or range) per product/service and estimated margin? Fixed and variable monthly costs? Revenue target for the first 12 months? Do you need initial capital — how much and from where?
**Generates:** `modelo-receita.md`, `estrutura-custos.md`, `precificacao.md`, `unit-economics.md` (CAC, LTV, payback, margin), `projecoes.md` (conservative / base / aggressive + break-even).

## PHASE 5 — Go-to-Market & Sales (`04-comercial`)
**Objective:** define how the company acquires and closes customers.
**Questions:** How does the customer discover you? Path from first contact to payment? Who sells (you, a team, self-service)? Target of new customers/month?
**Generates:** `funil-vendas.md`, `processo-comercial.md`, `playbook-vendas.md`, `metas-comerciais.md`.

## PHASE 6 — Marketing & Brand (`05-marketing`)
**Objective:** give the company voice, narrative, and channels.
**Questions:** How should the brand "sound" (technical, approachable, premium, irreverent)? 3 content pillars? Which channels is the customer already on? Entry offer (hook/lead magnet)?
**Generates:** `branding.md`, `estrategia-conteudo.md`, `canais.md`, `calendario-editorial.md`.

## PHASE 7 — Product (`06-produto`) — _skip if pure service_
**Objective:** specify what is delivered as a product.
**Questions:** Core product/feature of the MVP? What is out of scope for v1? How does the customer use it day to day? How do you measure that it is working?
**Generates:** `prd.md`, `roadmap.md`, `features.md`.

## PHASE 8 — Operations & Processes (`07-operacoes`)
**Objective:** ensure the company runs without depending only on the founder.
**Questions:** 3–5 processes that cannot fail (delivery, support, billing…)? Tools that sustain the operation? Who does what? Current bottlenecks?
**Generates:** `processos.md`, `stack-ferramentas.md`, `fornecedores.md`, and `sops/SOP-XX-*.md` for the critical processes.

## PHASE 9 — Tech & Infra (`08-tech`) — _only if there is digital infrastructure_
**Objective:** design the technical base.
**Questions:** Current or desired stack? Build vs. buy? Where it runs (cloud/VPS) and what scale is expected? Mandatory integrations?
**Generates:** `arquitetura.md`, `stack.md`, `infraestrutura.md`.

## PHASE 10 — People & Culture (`09-pessoas`)
**Objective:** structure who runs the company.
**Questions:** Who is here today and what role do they hold? 3 next hires by priority? How do you work (model, cadence)? Behaviors that define the culture?
**Generates:** `organograma.md`, `funcoes-responsabilidades.md` (RACI), `cultura.md`, `plano-contratacao.md`.

## PHASE 11 — Legal & Compliance (`10-juridico`)
**Objective:** give the operation legal grounding.
**Questions:** Entity type and ownership split (partners and %)? Partners/collaborators with a contract to formalize? What customer data do you handle (data-protection law — e.g. GDPR / LGPD / CCPA, per jurisdiction)? Do you need a sector license/regulation?
**Generates:** `estrutura-societaria.md`, `compliance.md`, templates in `contratos/`.
> Always include in the body: *"these are base documents; they do not replace review by a lawyer".*

## PHASE 12 — Governance & OKRs (`11-governanca`)
**Objective:** install the steering system.
**Questions:** North-star metric (the single one that best measures value delivered)? 3 objectives for the next quarter? Follow-up rituals? Essential dashboards?
**Generates:** `okrs.md`, `rituais.md`, `metricas.md` (north star + per area) and closes the cycle in `log.md`.

---

## Progress dashboard (keep in the root `index.md`)

| Phase | Area | Status |
|---|---|---|
| 0 | Discovery | ⬜ |
| 1 | Foundation | ⬜ |
| 2 | Strategy | ⬜ |
| 3 | Market | ⬜ |
| 4 | Financial | ⬜ |
| 5 | Sales | ⬜ |
| 6 | Marketing | ⬜ |
| 7 | Product | ⬜ |
| 8 | Operations | ⬜ |
| 9 | Tech | ⬜ |
| 10 | People | ⬜ |
| 11 | Legal | ⬜ |
| 12 | Governance | ⬜ |

Legend: ✅ done · 🚧 in progress · ⬜ pending. The `index_generator.py` regenerates this table from what exists on disk.

## references/type_vocabulary.md (inlined)

# `type` vocabulary and bundle structure

**Controlled** vocabulary for the frontmatter `type` field. Use exactly these values so agents can filter concepts by type consistently. The frontmatter rules are in [`okf_conformance.md`](okf_conformance.md).

## Folder → concept → `type` table

| Folder | Concepts (files) | `type` |
|---|---|---|
| `00-fundacao` | `identidade`, `manifesto` | `Foundation` |
| `00-fundacao` | `problema-solucao` | `Problem-Solution` |
| `01-estrategia` | `business-model-canvas`, `proposta-de-valor`, `posicionamento`, `vantagem-competitiva` | `Strategy` |
| `02-mercado` | `analise-mercado`, `concorrentes`, `swot` | `Market Analysis` |
| `02-mercado` | `icp-personas` | `Persona` |
| `03-financeiro` | `modelo-receita`, `estrutura-custos`, `precificacao`, `unit-economics`, `projecoes` | `Financial Model` |
| `04-comercial` | `funil-vendas`, `processo-comercial`, `metas-comerciais` | `Sales Process` |
| `04-comercial` | `playbook-vendas` | `Playbook` |
| `05-marketing` | `branding` | `Brand` |
| `05-marketing` | `estrategia-conteudo`, `canais`, `calendario-editorial` | `Content Strategy` |
| `06-produto` | `prd`, `roadmap`, `features` | `Product Document` |
| `07-operacoes` | `processos` | `Process` |
| `07-operacoes` | `sops/SOP-XX-*` | `Runbook` |
| `07-operacoes` | `stack-ferramentas`, `fornecedores` | `Operational Resource` |
| `08-tech` | `arquitetura`, `stack`, `infraestrutura` | `Architecture` |
| `09-pessoas` | `organograma`, `funcoes-responsabilidades`, `cultura`, `plano-contratacao` | `Organization` |
| `10-juridico` | `estrutura-societaria`, `compliance`, `contratos/*` | `Legal Document` |
| `11-governanca` | `okrs` | `OKR` |
| `11-governanca` | `metricas` | `Metric` |
| `11-governanca` | `rituais` | `Ritual` |

> The `okf_linter.py` and `scaffold_bundle.py` scripts load exactly this folder→type map. When adding a new concept, either it falls into an existing `type`, or you extend the vocabulary here **and** in the scripts.

## Frontmatter template (every concept)

```yaml
---
type: <one value from the table above>   # REQUIRED
title: <Display name>
description: <1-line summary>
tags: [<tag>, <tag>]
timestamp: 2026-06-19T10:00:00Z     # ISO 8601
resource: <canonical URI, if any — spreadsheet, doc, repo, dashboard>
status: draft                       # draft | in-review | approved
version: 0.1
---
```

## Bundle reference tree

```
{company-name}/
├── index.md            # dashboard + root listing (reserved, no type)
├── log.md              # decision history (reserved, no type)
├── 00-fundacao/        # identidade, problema-solucao, manifesto
├── 01-estrategia/      # business-model-canvas, proposta-de-valor, posicionamento, vantagem-competitiva
├── 02-mercado/         # analise-mercado, concorrentes, icp-personas, swot
├── 03-financeiro/      # modelo-receita, estrutura-custos, precificacao, unit-economics, projecoes
├── 04-comercial/       # funil-vendas, processo-comercial, playbook-vendas, metas-comerciais
├── 05-marketing/       # branding, estrategia-conteudo, canais, calendario-editorial
├── 06-produto/         # prd, roadmap, features   (skip if pure service)
├── 07-operacoes/       # processos, stack-ferramentas, fornecedores, sops/SOP-XX-*
├── 08-tech/            # arquitetura, stack, infraestrutura   (only if there is digital infrastructure)
├── 09-pessoas/         # organograma, funcoes-responsabilidades, cultura, plano-contratacao
├── 10-juridico/        # estrutura-societaria, compliance, contratos/*
└── 11-governanca/      # okrs, rituais, metricas
```

Every folder has its own `index.md`. The `06-produto` and `08-tech` folders are conditional (digital product/infrastructure).

## Naming (summary)

- Lowercase, no accents, hyphen instead of space (`unit-economics.md`).
- SOPs: `SOP-01-process-name.md` (`type: Runbook`).
- Contracts: files under `10-juridico/contratos/` (`type: Legal Document`); always include in the body: *"these are base documents; they do not replace review by a lawyer".*

## assets/exemplo-bundle/00-fundacao/identidade.md (inlined)

---
type: Foundation
title: Identity — Aurora Café
description: Purpose, mission, and non-negotiable values of Aurora Café
tags: [foundation, identity, culture]
timestamp: 2026-06-19T10:00:00Z
status: draft
version: 0.1
---

# Identity — Aurora Café

## Purpose

Turn the neighborhood's first hour of the day into a ritual worth waking up for.

## Mission

Serve coffee of traceable origin, in a space where people want to stay — not just pass through.

## Non-negotiable values

1. **Always-traceable bean.** We know the producer of every lot.
2. **Service that remembers your name.** Relationship, not transaction.
3. **Minimal waste.** Grounds, cups, and leftovers all have a destination.

> The concrete problem this solves is in [problema-solucao](problema-solucao.md).

## assets/exemplo-bundle/00-fundacao/index.md (inlined)

# 00 — Foundation

Anchoring Aurora Café's identity and the problem it solves.

## Concepts

| Concept | What it is | type | status |
|---|---|---|---|
| [identidade](identidade.md) | Purpose, mission, and values | Foundation | draft |
| [problema-solucao](problema-solucao.md) | The pain solved + how | Problem-Solution | draft |

## assets/exemplo-bundle/00-fundacao/problema-solucao.md (inlined)

---
type: Problem-Solution
title: Problem & Solution — Aurora Café
description: The concrete pain Aurora Café solves and how it solves it
tags: [foundation, problem-solution]
timestamp: 2026-06-19T10:00:00Z
status: draft
version: 0.1
---

# Problem & Solution — Aurora Café

## Problem

The neighborhood has no café worth lingering in — only grab-and-go counters where the coffee is an afterthought and no one learns your name. `[ASSUMPTION: to be confirmed with the founder in PHASE 1]`

## Solution

A neighborhood café built around traceable single-origin coffee and a space people *want* to stay in, anchoring the first hour of the day as a ritual.

> Anchored by the [Identity](identidade.md) — same purpose, mission, and values.

## assets/exemplo-bundle/index.md (inlined)

# Aurora Café — OKF Bundle (example)

A mini demonstration bundle of the format. Fictional company (a neighborhood café) with PHASE 1 (Foundation) filled in. Shows the reserved files (`index.md`, `log.md`) and a real concept with frontmatter `type`.

## Company data

- **Name:** Aurora Café
- **Stage:** idea
- **Model:** service (physical café)
- **Jurisdiction:** Brazil (MEI — *Microempreendedor Individual*, sole-proprietor entity — to be defined)

## Phase progress

| Phase | Area | Status |
|---|---|---|
| 0 | Discovery | ✅ |
| 1 | Foundation | 🚧 |
| 2 | Strategy | ⬜ |
| 3 | Market | ⬜ |

**Suggested next step:** add `00-fundacao/manifesto.md` to complete PHASE 1, then start PHASE 2 (Strategy).

## Folders

| Folder | What it is |
|---|---|
| [00-fundacao](00-fundacao/index.md) | Identity, problem-solution, manifesto |

## assets/exemplo-bundle/log.md (inlined)

# Decision log — Aurora Café

## 2026-06-19T10:00:00Z — Bundle created

- **What changed:** OKF skeleton generated; PHASE 0 (discovery) completed.
- **Decision:** position as a neighborhood café focused on specialty beans.
- **Discarded alternatives:** franchise model (high capital), delivery-only (loses the in-person ritual that is the differentiator).
- **Rationale:** the core value is the in-person experience; a franchise would dilute the brand too early.

## assets/frontmatter_template.md (inlined)

---
type: <one value from the vocabulary — see references/type_vocabulary.md>
title: <Concept display name>
description: <1-line summary>
tags: [<tag>, <tag>]
timestamp: 2026-06-19T10:00:00Z
resource: <canonical URI, if any — spreadsheet, doc, repo, dashboard>
status: draft
version: 0.1
---

# <Concept title>

<Body in markdown. Link to other concepts with relative links, e.g.:>
Derives from the [Value Proposition](../01-estrategia/proposta-de-valor.md).

<Mark assumptions with [ASSUMPTION] when the founder has not answered.>

## assets/index_template.md (inlined)

# <Area or Company Name>

<1 paragraph: purpose of this folder/area.>

## Concepts

| Concept | What it is | type | status |
|---|---|---|---|
| [identidade](identidade.md) | Purpose, mission, values | Foundation | draft |
| [problema-solucao](problema-solucao.md) | Pain + solution | Problem-Solution | draft |

<In the ROOT index.md, also include the 12-phase dashboard (see references/phase_playbook.md)
and the line "Suggested next step: ...".>

## assets/log_template.md (inlined)

# Decision log

Append-only history. Most recent entry at the top. Use an ISO 8601 timestamp.

## 2026-06-19T10:00:00Z — Bundle created

- **What changed:** OKF skeleton generated; PHASE 0 (discovery) completed.
- **Decision:** <the decision made>.
- **Discarded alternatives:** <options considered and why they were dropped>.
- **Rationale:** <justification>.

## scripts/index_generator.py (inlined — save as index_generator.py to run)

```python
#!/usr/bin/env python3
"""index_generator.py — (Re)generates the concept tables of the index.md files of an OKF bundle.

For each folder that has an `index.md` with the markers
`<!-- okf:index:start -->` ... `<!-- okf:index:end -->`, it reads the sibling concepts
(.md that are not index.md/log.md), extracts title/description/type/status from the
frontmatter, and regenerates the table between the markers.

By default it is a dry-run (shows what would change). Use --write to save.
Deterministic, standard library only.

Usage:
    python index_generator.py                      # demo on an embedded example bundle
    python index_generator.py ./my-company   # dry-run: shows proposed tables
    python index_generator.py ./my-company --write
    python index_generator.py ./my-company --output json
    python index_generator.py --sample
"""

import argparse
import json
import os
import sys
import tempfile

START = "<!-- okf:index:start -->"
END = "<!-- okf:index:end -->"
RESERVED = {"index.md", "log.md"}


def parse_frontmatter(text):
    if not text.startswith("---"):
        return {}
    end = text.find("\n---", 3)
    if end == -1:
        return {}
    fm = {}
    for line in text[3:end].strip("\n").splitlines():
        if line and not line.startswith((" ", "\t")) and ":" in line:
            key, _, val = line.partition(":")
            fm[key.strip()] = val.strip().strip('"').strip("'")
    return fm


def concept_rows(folder):
    rows = []
    for name in sorted(os.listdir(folder)):
        if not name.endswith(".md") or name in RESERVED:
            continue
        full = os.path.join(folder, name)
        if not os.path.isfile(full):
            continue
        try:
            with open(full, "r", encoding="utf-8") as f:
                fm = parse_frontmatter(f.read())
        except (IOError, OSError):
            fm = {}
        slug = name[:-3]
        title = fm.get("title", slug)
        what = fm.get("description", title)
        tp = fm.get("type", "?")
        status = fm.get("status", "")
        rows.append(f"| [{slug}]({name}) | {what} | {tp} | {status} |")
    if not rows:
        rows = ["<!-- (no concepts yet) -->"]
    return rows


def replace_between(text, body):
    si = text.find(START)
    ei = text.find(END)
    if si == -1 or ei == -1 or ei < si:
        return None  # no markers
    new_block = START + "\n" + "\n".join(body) + "\n" + END
    return text[:si] + new_block + text[ei + len(END):]


def process(bundle_dir, write):
    bundle_dir = os.path.abspath(bundle_dir)
    results = []
    for root, _, files in os.walk(bundle_dir):
        if "index.md" not in files:
            continue
        idx = os.path.join(root, "index.md")
        try:
            with open(idx, "r", encoding="utf-8") as f:
                text = f.read()
        except (IOError, OSError):
            continue
        if START not in text:
            continue
        rows = concept_rows(root)
        new_text = replace_between(text, rows)
        rel = os.path.relpath(idx, bundle_dir)
        changed = new_text is not None and new_text != text
        if write and changed:
            with open(idx, "w", encoding="utf-8") as f:
                f.write(new_text)
        results.append({
            "index": rel,
            "concepts": len([r for r in rows if r.startswith("|")]),
            "changed": changed,
            "rows": rows,
        })
    return {
        "bundle": bundle_dir,
        "mode": "write" if write else "dry-run",
        "indexes_processed": len(results),
        "indexes_changed": sum(1 for r in results if r["changed"]),
        "results": results,
    }


def build_sample_bundle(base):
    root = os.path.join(base, "exemplo")
    os.makedirs(os.path.join(root, "00-fundacao"), exist_ok=True)
    with open(os.path.join(root, "00-fundacao", "index.md"), "w", encoding="utf-8") as f:
        f.write("# Foundation\n\n## Concepts\n\n| Concept | What it is | type | status |\n|---|---|---|---|\n"
                + START + "\n" + END + "\n")
    with open(os.path.join(root, "00-fundacao", "identidade.md"), "w", encoding="utf-8") as f:
        f.write("---\ntype: Foundation\ntitle: Identity\ndescription: Purpose, mission, and values\n"
                "status: draft\n---\n\n# Identity\n")
    return root


def render_text(r):
    out = ["=" * 64, "INDEX GENERATOR (OKF)", f"Bundle: {r['bundle']}",
           f"Mode: {r['mode']}   index.md processed: {r['indexes_processed']}   "
           f"changed: {r['indexes_changed']}", "=" * 64]
    for item in r["results"]:
        flag = "CHANGE" if item["changed"] else "ok"
        out.append(f"\n[{flag}] {item['index']}  ({item['concepts']} concept(s))")
        for row in item["rows"]:
            out.append(f"    {row}")
    if r["mode"] == "dry-run":
        out.append("\n(dry-run: nothing saved. Use --write to apply.)")
    return "\n".join(out)


def main():
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except Exception:
        pass

    p = argparse.ArgumentParser(
        description="(Re)generates the concept tables of the index.md files of an OKF bundle.",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog=__doc__,
    )
    p.add_argument("path", nargs="?", help="Bundle folder (omitted = embedded example)")
    p.add_argument("--sample", action="store_true", help="Uses the embedded example bundle")
    p.add_argument("--write", action="store_true", help="Saves the changes (default: dry-run)")
    p.add_argument("--output", choices=("text", "json"), default="text")
    args = p.parse_args()

    if args.path and not args.sample:
        if not os.path.isdir(args.path):
            print(f"error: not a folder: {args.path}", file=sys.stderr)
            return 2
        result = process(args.path, args.write)
    else:
        with tempfile.TemporaryDirectory() as tmp:
            result = process(build_sample_bundle(tmp), args.write)
            result["bundle"] = "<embedded example bundle>"

    if args.output == "json":
        print(json.dumps(result, indent=2, ensure_ascii=False))
    else:
        print(render_text(result))
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/okf_linter.py (inlined — save as okf_linter.py to run)

```python
#!/usr/bin/env python3
"""okf_linter.py — Validates the OKF (Open Knowledge Format) conformance of a company bundle.

Rules checked (see references/okf_conformance.md):
  1. Every concept (.md that is not index.md/log.md) has frontmatter with a non-empty `type`.   [ERROR]
  2. The `type` belongs to the controlled vocabulary.                                            [WARNING]
  3. index.md / log.md do NOT have a `type`.                                                      [ERROR]
  4. Relative markdown links (.md) resolve to existing files.                                     [ERROR]
  5. Every folder with concepts has an index.md.                                                  [WARNING]

Exits with code 0 if there are no ERRORS (warnings do not fail). Deterministic, standard library only.

Usage:
    python okf_linter.py                       # lint an embedded example bundle (PASS)
    python okf_linter.py ./my-company
    python okf_linter.py ./my-company --output json
    python okf_linter.py --sample              # same as the first
"""

import argparse
import json
import os
import re
import sys
import tempfile

VALID_TYPES = {
    "Foundation", "Problem-Solution", "Strategy", "Market Analysis", "Persona",
    "Financial Model", "Sales Process", "Playbook", "Brand",
    "Content Strategy", "Product Document", "Process", "Runbook",
    "Operational Resource", "Architecture", "Organization", "Legal Document",
    "OKR", "Metric", "Ritual",
}

RESERVED = {"index.md", "log.md"}
LINK_RE = re.compile(r"\[[^\]]+\]\(([^)]+\.md)(?:#[^)]*)?\)")


def parse_frontmatter(text):
    """Returns (has_frontmatter, simple_dict). Minimal parser: top-level key: value pairs."""
    if not text.startswith("---"):
        return False, {}
    end = text.find("\n---", 3)
    if end == -1:
        return False, {}
    block = text[3:end].strip("\n")
    fm = {}
    for line in block.splitlines():
        if line and not line.startswith((" ", "\t")) and ":" in line:
            key, _, val = line.partition(":")
            fm[key.strip()] = val.strip().strip('"').strip("'")
    return True, fm


def lint(bundle_dir):
    findings = []  # each item: {severity, rule, path, detail}
    bundle_dir = os.path.abspath(bundle_dir)

    md_files = []
    dirs_with_concepts = set()
    for root, _, files in os.walk(bundle_dir):
        for name in files:
            if name.endswith(".md"):
                full = os.path.join(root, name)
                md_files.append(full)
                if name not in RESERVED:
                    dirs_with_concepts.add(root)

    for full in sorted(md_files):
        rel = os.path.relpath(full, bundle_dir)
        name = os.path.basename(full)
        try:
            with open(full, "r", encoding="utf-8") as f:
                text = f.read()
        except (IOError, OSError) as e:
            findings.append({"severity": "error", "rule": "read", "path": rel, "detail": str(e)})
            continue

        has_fm, fm = parse_frontmatter(text)
        is_reserved = name in RESERVED

        if is_reserved:
            if has_fm and fm.get("type"):
                findings.append({"severity": "error", "rule": "reserved_without_type", "path": rel,
                                 "detail": f"{name} is reserved and cannot have a `type`"})
        else:
            tp = fm.get("type", "").strip() if has_fm else ""
            if not tp:
                findings.append({"severity": "error", "rule": "type_required", "path": rel,
                                 "detail": "concept without `type` in frontmatter"})
            elif tp not in VALID_TYPES:
                findings.append({"severity": "warning", "rule": "type_unknown", "path": rel,
                                 "detail": f"`type: {tp}` outside the vocabulary"})

        # relative .md links resolve
        for m in LINK_RE.finditer(text):
            target = m.group(1)
            if target.startswith("http"):
                continue
            resolved = os.path.normpath(os.path.join(os.path.dirname(full), target))
            if not os.path.exists(resolved):
                findings.append({"severity": "error", "rule": "broken_link", "path": rel,
                                 "detail": f"link to nonexistent file: {target}"})

    # folders with concepts have an index.md
    for d in sorted(dirs_with_concepts):
        if not os.path.exists(os.path.join(d, "index.md")):
            rel = os.path.relpath(d, bundle_dir) or "."
            findings.append({"severity": "warning", "rule": "index_missing", "path": rel,
                             "detail": "folder with concepts without an index.md"})

    errors = [f for f in findings if f["severity"] == "error"]
    warnings = [f for f in findings if f["severity"] == "warning"]
    return {
        "bundle": bundle_dir,
        "md_files": len(md_files),
        "errors": len(errors),
        "warnings": len(warnings),
        "findings": findings,
        "verdict": "PASS" if not errors else "FAIL",
    }


def build_sample_bundle(base):
    """Creates a minimal and CONFORMANT bundle for demonstration; returns the path."""
    root = os.path.join(base, "exemplo")
    os.makedirs(os.path.join(root, "00-fundacao"), exist_ok=True)
    with open(os.path.join(root, "index.md"), "w", encoding="utf-8") as f:
        f.write("# Example\n\n[Foundation](00-fundacao/index.md)\n")
    with open(os.path.join(root, "log.md"), "w", encoding="utf-8") as f:
        f.write("# Log\n\n## 2026-01-01T00:00:00Z — created\n")
    with open(os.path.join(root, "00-fundacao", "index.md"), "w", encoding="utf-8") as f:
        f.write("# Foundation\n\n[identidade](identidade.md)\n")
    with open(os.path.join(root, "00-fundacao", "identidade.md"), "w", encoding="utf-8") as f:
        f.write("---\ntype: Foundation\ntitle: Identity\n---\n\n# Identity\n\nBack to [index](index.md).\n")
    return root


def render_text(r):
    out = []
    out.append("=" * 64)
    out.append("OKF LINTER")
    out.append(f"Bundle: {r['bundle']}")
    out.append(f".md files: {r['md_files']}   Errors: {r['errors']}   Warnings: {r['warnings']}")
    out.append("=" * 64)
    if not r["findings"]:
        out.append("  No problems found.")
    for f in r["findings"]:
        tag = "ERROR" if f["severity"] == "error" else "WARN "
        out.append(f"  [{tag}] {f['rule']:22s} {f['path']}: {f['detail']}")
    out.append("-" * 64)
    out.append(f"Verdict: {r['verdict']}")
    return "\n".join(out)


def main():
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except Exception:
        pass

    p = argparse.ArgumentParser(
        description="Validates the OKF conformance of a company bundle.",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog=__doc__,
    )
    p.add_argument("path", nargs="?", help="Bundle folder (omitted = embedded example bundle)")
    p.add_argument("--sample", action="store_true", help="Uses the embedded example bundle")
    p.add_argument("--output", choices=("text", "json"), default="text")
    args = p.parse_args()

    if args.path and not args.sample:
        if not os.path.isdir(args.path):
            print(f"error: not a folder: {args.path}", file=sys.stderr)
            return 2
        result = lint(args.path)
    else:
        with tempfile.TemporaryDirectory() as tmp:
            result = lint(build_sample_bundle(tmp))
            result["bundle"] = "<embedded example bundle>"

    if args.output == "json":
        print(json.dumps(result, indent=2, ensure_ascii=False))
    else:
        print(render_text(result))
    return 0 if result["verdict"] == "PASS" else 1


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/scaffold_bundle.py (inlined — save as scaffold_bundle.py to run)

```python
#!/usr/bin/env python3
"""scaffold_bundle.py — Creates the skeleton of an OKF (Open Knowledge Format) bundle for a company.

Generates the folder tree of the 12 phases, with an `index.md` in each folder, plus the
root `index.md` (phase dashboard) and the root `log.md`. Reserved files
(index.md / log.md) do NOT receive a `type`, per the OKF spec.

The `06-produto` and `08-tech` folders are only created with --has-product / --has-tech.

Deterministic. No LLM calls. Standard library only.

Usage:
    python scaffold_bundle.py                      # preview (dry-run) of "Example Company"
    python scaffold_bundle.py "My Company" --out ./my-company
    python scaffold_bundle.py "Acme" --out ./acme --has-product --has-tech
    python scaffold_bundle.py "Acme" --out ./acme --dry-run --output json
    python scaffold_bundle.py --sample             # same as the first (preview, does not write)
"""

import argparse
import json
import os
import re
import sys
import unicodedata

# Phase folders. (slug, label, conditional?)
FOLDERS = [
    ("00-fundacao", "Foundation", None),
    ("01-estrategia", "Strategy", None),
    ("02-mercado", "Market", None),
    ("03-financeiro", "Financial", None),
    ("04-comercial", "Sales", None),
    ("05-marketing", "Marketing", None),
    ("06-produto", "Product", "has_product"),
    ("07-operacoes", "Operations", None),
    ("08-tech", "Tech", "has_tech"),
    ("09-pessoas", "People", None),
    ("10-juridico", "Legal", None),
    ("11-governanca", "Governance", None),
]

# Dashboard: (phase number, area) — phase 0 = discovery, no folder of its own.
DASHBOARD = [
    (0, "Discovery"), (1, "Foundation"), (2, "Strategy"), (3, "Market"),
    (4, "Financial"), (5, "Sales"), (6, "Marketing"), (7, "Product"),
    (8, "Operations"), (9, "Tech"), (10, "People"), (11, "Legal"),
    (12, "Governance"),
]


def slugify(name):
    """lowercase, no accents, hyphen instead of space."""
    nfkd = unicodedata.normalize("NFKD", name)
    ascii_only = "".join(c for c in nfkd if not unicodedata.combining(c))
    ascii_only = ascii_only.lower()
    ascii_only = re.sub(r"[^a-z0-9]+", "-", ascii_only).strip("-")
    return ascii_only or "company"


def planned_folders(has_product, has_tech):
    flags = {"has_product": has_product, "has_tech": has_tech}
    out = []
    for slug, label, cond in FOLDERS:
        if cond is None or flags.get(cond):
            out.append((slug, label))
    return out


def root_index(name, folders):
    rows = "\n".join(f"| {n} | {area} | ⬜ |" for n, area in DASHBOARD)
    folder_rows = "\n".join(f"| [{slug}]({slug}/index.md) | {label} |" for slug, label in folders)
    return (
        f"# {name} — OKF Bundle\n\n"
        "Company documented as code (Open Knowledge Format v0.1). "
        "Each file is a concept; relations are markdown links; `index.md`/`log.md` are reserved.\n\n"
        "## Company data\n\n"
        f"- **Name:** {name}\n- **Stage:** _(to be filled in PHASE 0)_\n"
        "- **Model:** _(service / product / SaaS / marketplace / hybrid)_\n\n"
        "## Progress of the 12 phases\n\n"
        "| Phase | Area | Status |\n|---|---|---|\n"
        f"{rows}\n\n"
        "Legend: ✅ done · 🚧 in progress · ⬜ pending.\n\n"
        "**Suggested next step:** start PHASE 0 (discovery).\n\n"
        "## Folders\n\n"
        "| Folder | Area |\n|---|---|\n"
        f"{folder_rows}\n"
    )


def root_log(name):
    return (
        f"# Decision log — {name}\n\n"
        "Append-only history. Most recent entry at the top. ISO 8601 timestamp.\n\n"
        "## 2026-01-01T00:00:00Z — Bundle created\n\n"
        "- **What changed:** OKF skeleton generated by scaffold_bundle.py.\n"
        "- **Decision:** _(to be recorded)_.\n"
        "- **Discarded alternatives:** _(to be recorded)_.\n"
        "- **Rationale:** _(to be recorded)_.\n"
    )


def folder_index(label):
    return (
        f"# {label}\n\n"
        "_(1 paragraph: purpose of this area.)_\n\n"
        "## Concepts\n\n"
        "| Concept | What it is | type | status |\n|---|---|---|---|\n"
        "<!-- okf:index:start -->\n"
        "<!-- (no concepts yet — generated by index_generator.py) -->\n"
        "<!-- okf:index:end -->\n"
    )


def build_plan(name, out_dir, has_product, has_tech):
    """Returns a list of (relative_path, content) that would be written."""
    folders = planned_folders(has_product, has_tech)
    files = [
        ("index.md", root_index(name, folders)),
        ("log.md", root_log(name)),
    ]
    for slug, label in folders:
        files.append((f"{slug}/index.md", folder_index(label)))
    return files


def write_plan(out_dir, files, force):
    written, skipped = [], []
    for rel, content in files:
        dest = os.path.join(out_dir, rel)
        os.makedirs(os.path.dirname(dest), exist_ok=True)
        if os.path.exists(dest) and not force:
            skipped.append(rel)
            continue
        with open(dest, "w", encoding="utf-8") as f:
            f.write(content)
        written.append(rel)
    return written, skipped


def main():
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except Exception:
        pass

    p = argparse.ArgumentParser(
        description="Creates the skeleton of an OKF bundle for a company.",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog=__doc__,
    )
    p.add_argument("name", nargs="?", help="Company name (omitted = example preview)")
    p.add_argument("--out", help="Destination folder (default: ./<name-slug>)")
    p.add_argument("--has-product", action="store_true", help="Includes the 06-produto folder")
    p.add_argument("--has-tech", action="store_true", help="Includes the 08-tech folder")
    p.add_argument("--force", action="store_true", help="Overwrites existing files")
    p.add_argument("--dry-run", action="store_true", help="Does not write; only shows the plan")
    p.add_argument("--sample", action="store_true", help="Preview of 'Example Company' (does not write)")
    p.add_argument("--output", choices=("text", "json"), default="text")
    args = p.parse_args()

    sample_mode = args.sample or not args.name
    name = args.name or "Example Company"
    dry = args.dry_run or sample_mode
    out_dir = args.out or os.path.join(".", slugify(name))

    files = build_plan(name, out_dir, args.has_product, args.has_tech)

    if dry:
        written, skipped = [], []
        action = "PREVIEW (nothing written)"
    else:
        written, skipped = write_plan(out_dir, files, args.force)
        action = "WRITTEN"

    result = {
        "name": name,
        "out_dir": out_dir,
        "action": action,
        "planned_files": [rel for rel, _ in files],
        "written": written,
        "skipped_existing": skipped,
        "has_product": args.has_product,
        "has_tech": args.has_tech,
    }

    if args.output == "json":
        print(json.dumps(result, indent=2, ensure_ascii=False))
    else:
        print("=" * 64)
        print("SCAFFOLD OKF BUNDLE")
        print(f"Company: {name}")
        print(f"Destination: {out_dir}   [{action}]")
        print("=" * 64)
        for rel, _ in files:
            mark = "+" if (dry or rel in written) else ("=" if rel in skipped else " ")
            print(f"  [{mark}] {rel}")
        if skipped:
            print(f"\n{len(skipped)} file(s) preserved (use --force to overwrite).")
        if dry:
            print("\n(dry-run/sample: nothing was written. Run with a name + --out to generate.)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
```
