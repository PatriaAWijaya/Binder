---
name: google-ads-launch-framework
description: 'Case study from MariCleo Studio: a reusable Google Ads launch framework that turns a launch into a fill-in-the-blanks operation, protecting the chain from ad click to real revenue with contracts, gates, and verification. Method overview only — client configs and production data stay confidential; includes a fictional demo conversion-goals YAML.'
---

## Note on inlined files (BINDER)

This entry is a **case study, not a procedural skill**: the framework is
published as a method overview on purpose — client configurations,
operational mechanisms, and production data stay confidential (see the
"What is deliberately not shown" section below). The README that follows is
reproduced verbatim as the case-study document.

The `demo/` fragment the README points to ("See [`demo/`](demo/) for a
fictional, illustrative fragment of one module.") is inlined verbatim at the
end of this file, under "## demo/conversion-goals.demo.yaml (inlined)". The
source folder contains only these two files, so there are no other bundled
files and no dangling file references.

# Reusable Google Ads Launch Framework

A case study. The methodological frame is shown here; client configurations,
operational mechanisms, and production data stay confidential. This is the one
framework in this toolkit published as a method overview rather than as a full
skill, on purpose.

**By [Maryna Skachek](https://maricleo-studio.vercel.app/) · MariCleo Studio**

> Le cadre méthodologique est présenté ici. Les configurations clients, les
> mécanismes opérationnels et les données de production restent confidentiels.

## Context

Most paid-ad budgets do not die in the auction. They die in the gaps between five
systems that never talk to each other: the landing pages, the analytics and
consent layer, the CRM, the ad account, and the payment or booking system. Every
launch gets re-improvised across those gaps. Someone forgets one tracking step,
spend starts flowing before anyone can trust the numbers, and a month later the
only honest answer to "what worked?" is a shrug with a dashboard behind it.

## Objective

Turn a launch from an act of heroism into a fill-in-the-blanks operation: a
reusable system that cuts preparation time and makes it structurally difficult
to spend money on traffic nobody is measuring.

## The chain the framework protects

```mermaid
flowchart LR
  A([Ad click]) --> B[Search intent]
  B --> C[Landing variant<br/>message match]
  C --> D[Consent + tracking<br/>Consent Mode v2]
  D --> E[Lead captured<br/>click id preserved]
  E --> F[Qualified offline<br/>CRM / booking]
  F --> G[Deposit / sale<br/>real revenue]
  G -. offline conversion<br/>fed back .-> H{{Smart bidding}}
  H -. optimizes toward<br/>real revenue .-> A
  classDef money fill:#dcfce7,stroke:#16a34a,color:#14532d;
  classDef bid fill:#dbeafe,stroke:#2563eb,color:#1e3a8a;
  class G money
  class H bid
```

It is a loop, not a line: the real downstream revenue is fed back so bidding
optimizes toward paying customers, not the cheapest form fill. Every arrow is a
place a launch usually breaks, and the framework makes each one a contract with
an acceptance test.

## Architecture: one engine, project-specific fuel

The method is the engine: contracts, gates, verification, checklists. It never
changes and it never stores a client's data. Each project brings its own fuel:
audiences, offers, conversion values, proof. The engine without fuel does
nothing; the fuel without the engine burns.

Every rule in the framework carries a label, so an agency habit can never dress
up as a law of the platform:

- **[PLATFORM]** a Google-supported requirement, backed by an official source
- **[DEFAULT]** an agency default or guardrail, override it with a reason
- **[PROJECT]** a per-project decision: budget, vertical, demand, deadline

That one distinction removes an entire class of expensive folklore, the "always
do X" rules that were true for one account in one year and then got repeated
forever.

## Core modules

Conversion goals, event map, consent contract, click attribution, campaign
manifest, tracking QA, ownership map, and a go/no-go runbook. Each module is a
contract with its own acceptance tests, and each composes with the analytics and
consent layers instead of duplicating them. Nothing launches on "it seems set
up": a test lead has to be visible in the ad account before the first euro of
spend.

## Trust system

Platform claims are verified against primary Google sources, never repeated from
memory and never accepted because several AI assistants agree. That last rule
earned its place: during the build, a bidding-strategy claim endorsed by three
assistants turned out to be inverted against Google's own documentation. It read
plausibly, it was confidently phrased, and it was backwards. Verification caught
it before it could fossilize into the framework. Consensus is not a source; a
document is.

Unverified items stay visibly marked as unverified. A gap in the data remains a
visible gap, not a plausible guess wearing a suit.

## Validation

Before the framework was declared ready, it was checked the way production code
is checked: YAML parsing, cross-reference resolution across every file, a
contradiction scan for stale rules, and source verification of the platform
claims. Declaring a system reusable is easy; proving its files agree with each
other is the part that counts.

## What is deliberately not shown

Client values and current weaknesses, budgets and conversion values, campaign URL
manifests, CRM structure and live statuses, internal file paths, private
operational skills, and the exact reproducible instructions. Those remain part of
MariCleo Studio's internal methodology. A portfolio should show the level of
thinking, not hand over the working machine.

See [`demo/`](demo/) for a fictional, illustrative fragment of one module.

## Business result of the system

Stated honestly, without promising a cheaper click that only data can prove:
launches become shorter and repeatable, the chain from ad click to real business
outcome becomes measurable end to end, and every gate has a named owner, so a
launch stops depending on one person remembering every step. The competitive
edge stays private. The discipline is what is on display here.

## demo/conversion-goals.demo.yaml (inlined)

```yaml
# DEMO ONLY - fictional project, illustrative values. Not a real client config.
# Shows the SHAPE of the conversion taxonomy that drives bidding. The production
# implementation (real values, integrations, QA, ownership) stays internal to
# MariCleo Studio.

project: "demo-alpine-yoga-retreats"   # fictional
currency: "EUR"
updated: "2026-07-20"

conversions:
  - name: purchase                 # the money (retreat booking)
    role: primary
    counts_toward_bidding: true
    value: dynamic
    value_source: "order total"
    dedup_key: "order_id"
    owner: "e-commerce / payment system"
    fires_when: "payment confirmed paid, once"

  - name: qualified_lead
    role: secondary                # promote to primary only if purchases are sparse
    counts_toward_bidding: false
    value: "fixed: proxy or none"
    dedup_key: "lead_id + click_id"
    owner: "CRM / booking status"
    fires_when: "lead marked qualified offline"

  - name: enquiry_submit
    role: secondary
    counts_toward_bidding: false
    value: none
    owner: "form endpoint"
    fires_when: "server returns success, once (not on browser submit)"

# Illustrative guardrails (the full set is part of the internal method):
rules:
  - "Exactly one outcome carries the real money value."
  - "A soft conversion is never the sole bidding target when the goal is bookings."
  - "value currency == account currency == offline-feed currency."
  - "No personal data in any value or parameter."

# NOTE: the production version adds attribution windows, consent fields, refund
# handling, import method, ownership, and a full QA gate. Those stay confidential.
```
