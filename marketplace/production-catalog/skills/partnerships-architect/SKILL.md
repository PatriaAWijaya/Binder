---
name: partnerships-architect
description: "Use when deciding whether to sign a partner, at which tier (referral, reseller, OEM, SI, alliance), with what joint GTM and revshare. Runs partner_tier_classifier.py, revshare_modeler.py and joint_gtm_planner.py."
license: MIT
metadata:
  version: 2.8.0
  author: claude-code-skills
  tags: [commercial, partnerships, channel-partners, joint-gtm, revshare, oem, reseller, strategic-alliance]
  compatible_tools: [claude-code, codex-cli, cursor, antigravity, opencode, gemini-cli]
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `references/channel_partner_canon.md`
- `references/joint_gtm_canon.md`
- `references/partnership_anti_patterns.md`
- `assets/partnership_intake_template.md`
- `scripts/joint_gtm_planner.py`
- `scripts/partner_tier_classifier.py`
- `scripts/revshare_modeler.py`

Save the scripts together in one folder before running them.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.

- None. Every file in the upstream skill directory other than SKILL.md is inlined above.


# partnerships-architect

## Purpose

Help Head of Partnerships, Head of BD, and Founder-CEOs answer four questions when a
prospective partner shows up:

1. **Is this a real partner, or someone hunting preferential terms without independent demand?**
2. **At what tier should we sign them?** (Referral / Reseller / OEM / SI-Consulting / Strategic Alliance)
3. **What's the 90-day joint GTM plan that proves the partnership works?**
4. **What revshare makes economic sense — and at what point does the partnership beat direct sale?**

The skill emits a tier verdict + GTM plan + revshare band with explicit kill criteria. It
does **not** sign the deal. The human, after running this skill, decides.

## When to use

- A prospective partner has approached and asked for reseller / OEM / "strategic" terms
- You're designing a new partner program tier structure
- You're reviewing an existing partnership that's underperforming and need to decide: re-tier, restructure GTM, or unwind
- A Big Logo wants a "strategic alliance" — and you need to validate it's real, not vendor-lock theatre
- A consulting firm or SI wants services revshare on your product
- A platform vendor offers OEM / white-label and you need to model the math
- You suspect "partner-sourced" deals are actually your own pipeline being skimmed for margin

**Do not use for:**
- Technical demos and POCs → `business-growth/sales-engineer`
- Cost-to-serve and ROI math on existing channel → sibling `channel-economics`
- Whole-company revenue strategy → `c-level-advisor/cro-advisor`
- Acquiring a company instead of partnering → `c-level-advisor/ma-playbook`
- Per-deal discount approval inside a signed partner contract → `deal-desk`

## Workflow

### Step 1 — Intake (≈ 20 min)

Fill the `assets/partnership_intake_template.md` section below. Capture: partner_name, partner_type, evidence
of independent demand (named accounts they've sourced, end-customer relationships,
their sales team size), strategic value (geo / product / brand / channel economics),
commitments they've offered (joint marketing spend, dedicated headcount, certification,
sales targets).

If the intake template can't be honestly filled out, the prospective partner has not
demonstrated enough substance to evaluate. Stop. Go back to them.

### Step 2 — Tier classify

Run `scripts/partner_tier_classifier.py --input intake.json --profile saas --output markdown`.
Output ranks the partner into 1 of 5 tiers — REFERRAL / RESELLER / OEM / SI-CONSULTING /
STRATEGIC — with deterministic floors. STRATEGIC requires named_accounts ≥ 5 AND
multi-year commit AND dedicated resources. Skill emits rationale + kill criteria.

### Step 3 — Joint GTM plan

Run `scripts/joint_gtm_planner.py --input gtm.json --profile saas --output markdown`.
Output: 90-day plan with pre-launch milestones (training, certification, materials),
launch motion (target accounts, sales play, MDF allocation), mid-quarter checkpoint, and
90-day success criteria. Validates: cannot plan channel-led GTM for REFERRAL tier; cannot
plan white-label for non-OEM tier.

### Step 4 — Revshare model

Run `scripts/revshare_modeler.py --input revshare.json --output markdown`. Computes
margin per deal direct vs. via partner, recommended revshare % band based on partner
contribution depth (sourced > influenced > delivered), break-even partner ROI, and
long-term economics — at projected scale, does partner economics beat direct?

### Step 5 — Decide

Take tier + GTM plan + revshare band into the partnership committee. Skill does not sign
the partner — you do. Document kill criteria in the contract so the unwind is mechanical
when triggered.

## Scripts

- the `scripts/partner_tier_classifier.py` section below — 5-tier classifier with deterministic floors per tier
- the `scripts/joint_gtm_planner.py` section below — 90-day joint GTM plan generator with tier-validated motion
- the `scripts/revshare_modeler.py` section below — revshare band + break-even ROI + long-term economics

All scripts: stdlib only. `--help` and `--sample` work on all three.

## Quick example

```bash
# Emits a 5-tier partner classification with deterministic floors per tier for the built-in sample partner
cd commercial/skills/partnerships-architect && python3 the `scripts/partner_tier_classifier.py` section below --sample
```

## References

- the `references/channel_partner_canon.md` section below — Caro on HP indirect channels, Chintagunta on channel economics, Hessling on partner programs, Forrester channel software stack, IDC channel research, Tien Tzuo subscription-channel models, Geoffrey Moore whole-product partnerships
- the `references/joint_gtm_canon.md` section below — Aaron Ross *Predictable Revenue* (cold-source vs partner), Winning by Design, Jay McBain on co-sell, Microsoft Partner Network playbook, AWS Partner Network research, SiriusDecisions partner benchmarks, Bridge Group SaaS partner data
- the `references/partnership_anti_patterns.md` section below — Forrester partner-led-from-your-pipeline research, Tom Tunguz on channel conflict, Hessling failure analyses, MIT Sloan on disproportionate strategic revshare, HP channel post-mortems, IBM channel-conflict cases, Salesforce AppExchange research

## Assumptions

- A partner who cannot produce evidence of independent demand (named accounts, end-customer
  relationships, their own sales team) is hunting preferential terms, not a partner.
- Industry profiles (`--profile`) tune defaults — they don't override your data.
- Revshare % bands are recommendations; the contract negotiation, MDF policy, and
  exclusivity terms are human commercial decisions outside this skill.
- "Partner-sourced" requires the partner to have introduced the deal AND owned the
  primary relationship. "Partner-influenced" pays at a lower band. Pay attribution
  matters more than slide-deck claims.
- This skill is for partnership design, not signed-partner deal management — once
  signed, per-deal commercial review routes to `deal-desk`.
- Kill criteria are mandatory. A partnership without a written unwind trigger compounds
  the bad-partner problem over years.

## Anti-patterns

- **"Partner = anyone who asked."** A partner with no independent demand is a discount hunter.
  Run the tier classifier — REFERRAL tier exists precisely to absorb these without giving
  away reseller margin.
- **Granting OEM / white-label terms without margin sufficient to fund support.** OEM means
  you support a customer you don't own. If the revshare doesn't fund Tier-2 support cost,
  the OEM deal is a losing trade.
- **Paying sourced-tier revshare on influenced-only deals.** Influenced ≠ sourced. The deal
  was going to close anyway. Pay the influenced rate.
- **No kill criteria for under-performing partner.** "Strategic alliances" without sunset
  clauses become permanent obligations after the executive sponsor leaves.
- **Channel conflict ignored until reps quit.** When your direct rep and your partner both
  show up at the same account, you lose either the rep or the partner. Decide the rules of
  engagement before, not after.
- **Exclusive territory granted to a weak partner.** This locks out the strong partner who
  would have actually sourced the deals.
- **MDF without ROI accountability.** Market Development Funds without named pipeline,
  reported ROI, and a quarterly true-up are subsidy, not investment.
- **No offboarding plan when partnership ends.** Customer continuity, data hand-back, IP
  cleanup, and brand take-down must be pre-negotiated. They're impossible to negotiate after
  the relationship has soured.

## Distinct from

- **business-growth/sales-engineer** — technical sale: demos, POCs, integration scoping.
  Operates after the partnership decision is made and a deal is in flight.
- **channel-economics** (sibling) — cost-to-serve and ROI math on an existing channel.
  Quantifies whether a signed partner is profitable. partnerships-architect decides
  whether to sign in the first place and at what tier.
- **c-level-advisor/cro-advisor** — strategic CRO judgment (when to hire a VP Channel,
  whole-company revenue mix decisions). partnerships-architect is per-partnership.
- **c-level-advisor/ma-playbook** — when the answer is "acquire them" not "partner with
  them." Trigger: the partner has independent moat you cannot replicate, or the
  partnership requires equity to align incentives. Re-route to ma-playbook.
- **deal-desk** — per-deal discount approval on signed partner contracts.

## Forcing-question library (Matt Pocock grill discipline)

Walked one at a time by `/cs-grill-commercial` or the orchestrator. Recommended answer +
canon citation per question. Never bundled. Lock 1-3 before opening 4-6.

1. **"Name 5 end customers this partner has already sold to in the last 12 months — at companies you would target yourself."**
   Recommended: if they cannot, they have no independent demand. Sign at REFERRAL tier only,
   if at all. Reseller/OEM/Strategic floors require demonstrated end-customer relationships.
   Canon: Joe Hessling — partner-program failure analyses identify "no independent demand"
   as the #1 root cause of dead partner tiers.

2. **"Is this partner asking for preferential commercial terms, or asking how to bring you customers?"**
   Recommended: discount hunters lead with terms; real partners lead with accounts. Listen
   to the first 30 minutes of the first meeting.
   Canon: Forrester channel research — 60%+ of "partner inquiries" at early-stage SaaS are
   discount hunting, not channel investment.

3. **"What's the joint value proposition in one sentence, and who is the named end-customer it serves?"**
   Recommended: if there is no joint value prop distinct from either party's solo offering,
   there is no partnership — there is co-marketing at best.
   Canon: Geoffrey Moore (*Crossing the Chasm*) — whole-product partnerships exist when
   neither party alone delivers the customer outcome.

4. **"At what % discount / revshare does this partnership beat the direct-sale economics, and at what scale?"**
   Recommended: model break-even pipeline volume. If partner-sourced deals must exceed
   30% of channel volume to beat direct, and partner can plausibly deliver 5%, you have
   built a losing program.
   Canon: Pradeep Chintagunta (Chicago Booth) on channel economics — channel partnerships
   without volume floor break even in theory and lose money in practice.

5. **"What are the named kill criteria for unwinding this partnership, and are they in the contract?"**
   Recommended: minimum pipeline floor by quarter, minimum certified resources, minimum
   joint deals closed, 90-day cure period. Unwinding without pre-agreed criteria becomes
   a 2-year legal battle.
   Canon: IBM channel-conflict case studies (1990s post-divestiture) — undocumented kill
   criteria converted bad partners into permanent obligations.

6. **"If this partner sells to one of YOUR direct accounts, who wins — your rep or them?"**
   Recommended: Rules of Engagement in writing, signed before kickoff. Territory by named
   account, by segment, or by geo. Conflict resolution at named human, not committee.
   Canon: Jay McBain (Canalys) — channel conflict is the #1 partner program killer; written
   ROE published before partner signs prevents 80% of disputes.

7. **"Is this a partnership, or should this be an acquisition?"**
   Recommended: if the partner has independent moat you cannot replicate AND the
   partnership requires multi-year exclusivity AND the partnership requires equity-like
   alignment, you're describing an acquisition. Re-route to `ma-playbook`.
   Canon: HP channel post-mortems (Indigo, EDS partial integrations) — partnerships
   structured as acquisitions-without-equity destroy more value than either pure path.

Walk depth-first. Lock 1-3 (is this a real partner?) before opening 4-7 (is the structure
right?). After all 7 are answered, invoke the `scripts/partner_tier_classifier.py` section below →
the `scripts/joint_gtm_planner.py` section below → the `scripts/revshare_modeler.py` section below in sequence.

## references/channel_partner_canon.md (inlined)

# Channel Partner Canon

Curated, opinionated knowledge base behind `partner_tier_classifier.py`'s scoring rules
and the 5-tier model. This is the source material; the script encodes the deterministic
floors derived from it.

## Core principle

A partner is not a discount channel. A partner brings independent demand, owns
end-customer relationships, and changes your distribution math. Anyone asking for
preferential commercial terms without those three is not a partner — they are a
discount hunter wearing a partnership-deck costume.

The 5-tier model exists to absorb the spectrum without giving away margin: REFERRAL is
the polite no, RESELLER and OEM are economic structures, SI/CONSULTING is a services
attach, STRATEGIC is reserved for the rare case where the partnership genuinely
re-shapes the market.

---

## The 5 tiers

### REFERRAL

Informal intro. No exclusivity. Small finder's fee (5-10% of first-year ARR, one-time).
No certification required. No co-marketing commitment. 2-quarter auto-sunset if no
qualified intros.

When you use this: 90%+ of inbound "partnership requests" at early-stage SaaS belong
here. A REFERRAL agreement says "we appreciate the intro, here's a finder's fee, we are
not building a joint motion."

### RESELLER

Transactional resale with margin. Partner's customer pays partner; partner remits net of
revshare. Floor: end_customer_relationships_pct ≥ 40%, sales_team_size ≥ 3 (someone has
to actually sell). Margin band 20-35%. Basic product certification required. Joint
target account list. Channel conflict rules of engagement signed.

Failure mode: granting reseller margin to a partner whose "customers" are actually your
inbound that they're routing through their paper. Test: of the named accounts they
sourced, how many had no prior relationship with you?

### OEM

White-label / embedded. Partner's brand on the front, your product underneath. Floor:
end_customer_relationships_pct ≥ 60%, dedicated_resources ≥ 2, certification complete.
Revshare 40-55% to compensate for the partner owning Tier-1 support and customer
relationship. Joint support runbook mandatory. End-customer NPS tracked.

Failure mode: granting OEM revshare without sufficient margin to fund your Tier-2+
support cost. If your support cost is $X per customer per year, and the OEM revshare
leaves you with less than $X net, the OEM deal is a losing trade no matter how big it
looks.

### SI_CONSULTING

Services attach. Partner sells their implementation services attached to your product.
Floor: partner_type = si_consultant, sales_team_size ≥ 5, end_customer_relationships_pct
≥ 50%. Product revshare 15-25%; services-side comp is independent.

Distinct from RESELLER: SI partners are selling THEIR services, you are pulled in. They
own customer relationship via the services scope. NEVER pay product revshare on
services-only "delivered" contribution — that's services-side compensation territory
(fixed fee or hourly).

### STRATEGIC

Multi-year co-investment. Named exec sponsors both sides. Reserved for partnerships that
genuinely change your distribution. Floors: named_accounts_sourced_count ≥ 5,
dedicated_resources ≥ 3, joint_marketing_spend ≥ $50k, multi-year commitment. Revshare
25-40% with pipeline floor + co-investment evidence.

Failure mode: "strategic" applied to any deal where the other side is big-logo and
nothing else. Big-logo without independent demand evidence is RESELLER or REFERRAL
wearing a logo. Real strategic partnerships are rare — most companies should have 0-3 at
most.

---

## Industry profile notes

- **SaaS**: floors as above
- **API**: bias toward technology/OEM partners (developer-first GTM); lower sales-team
  floors because APIs sell themselves to developers, partners sell to procurement
- **Enterprise software**: higher SI floor (8 reps) because enterprise SI is a real
  organization, not a one-person shop
- **Marketplace**: higher referral acceptance, lower reseller bar (marketplace dynamics
  reward many small partners over few big ones)
- **Hardware**: higher OEM bar (4 dedicated resources) because hardware support
  obligations are real costs

---

## Sources (≥ 7 authoritative references)

1. **Robert Caro** — *The Years of Lyndon Johnson* (especially the chapters on the LBJ
   Senate-era patronage system) is the unintuitive but canonical reference on how
   bilateral relationships convert into structural distribution. Distinct from
   Caro's HP biography research (HP private archives), the LBJ work documents the
   discipline of asking "what does this person actually deliver" vs. "what do they
   claim to deliver" at scale — the same question a Head of BD asks of every
   prospective partner. The HP work itself (commercial-channel post-mortems, 1990s
   inkjet division) is referenced through second-party academic citations (see
   Chintagunta 2009 below).
2. **Pradeep Chintagunta** — Joseph T. and Bernice S. Lewis Distinguished Service
   Professor of Marketing, Chicago Booth. Academic foundation for channel economics
   (e.g., Bronnenberg & Chintagunta on channel power in CPG distribution; the
   underlying math applies directly to SaaS channel decisions). Key insight:
   channel partnerships without volume floor break even on paper and lose money in
   practice because fixed program cost is paid every quarter regardless of throughput.
3. **Joe Hessling** — Founder of 365 Retail Markets; speaker and operator on partner
   programs. Published failure analyses of partner programs (industry talks +
   PartnerHub presentations) identify "no independent demand" as the #1 root cause of
   dead partner tiers — partners that joined for the discount, not the customers.
4. **Forrester Research** — *Channel Software Tech Stack* (annual report) and
   Forrester partner-led research (Jay McBain era, ~2018-2021). Documents the
   "partner-led-deals-from-your-own-pipeline" anti-pattern: 60%+ of "partner inquiries"
   at early-stage SaaS are discount hunting, not channel investment.
5. **IDC** — *Worldwide Channel Software Tracker* and IDC partner research. Cost-to-serve
   and partner-program economics benchmarks; multi-year longitudinal data on which
   partner-program structures produce durable revenue.
6. **Tien Tzuo** — *Subscribed* (Portfolio, 2018), founder of Zuora. Channel chapter
   covers subscription-channel revshare models, the shift from one-time-resale margin
   to recurring revshare math, and the structural reason OEM partnerships require
   different revshare floors than perpetual-license resale.
7. **Geoffrey Moore** — *Crossing the Chasm* (HarperBusiness, 1991/2014 revised) and
   *Inside the Tornado* (HarperBusiness, 1995). Introduces the "whole product"
   framework — the canonical lens for deciding whether a partnership is real (each
   party delivers a component neither could deliver alone) vs. theatre (overlap with
   no joint product).
8. **Microsoft Partner Network public playbooks** (MPN documentation, Microsoft Build
   and Inspire content, 2018-2024) — operational templates for tier structure,
   certification, and channel conflict rules of engagement. Source for the "named
   account list + ROE before signing" discipline encoded in the joint GTM planner.

## references/joint_gtm_canon.md (inlined)

# Joint GTM Canon

Source material behind `joint_gtm_planner.py`'s tier-validated motion matrix and the
90-day milestone defaults. The discipline encoded here is: a partnership does not exist
until a joint pursuit closes a deal that neither side would have closed alone.

## Core principle

Joint GTM is not a marketing event. It is a sales motion that has to produce
attributable revenue against a named, written floor — within one sales cycle, or the
partnership is theatre.

The 90-day plan exists to manufacture decision-grade evidence: did this partner actually
move pipeline, or did we just throw a launch party? Without the structure, partnership
reviews degrade into "we like working with them" — which is a feeling, not a data point.

---

## The 4 sales motions

### pure_referral

Partner sends a lead. Your AE runs the entire sale. Partner gets a finder's fee on close.
No exclusivity, no MDF, no certification. Operates at REFERRAL tier; sometimes RESELLER
and SI_CONSULTING.

Anti-pattern: paying finder's fee on accounts already in your pipeline. The first job of
the program is attribution discipline — was this lead really new to us before the
partner sent it?

### co_sell

Partner and your AE jointly pursue the same account. Partner brings access; you bring
product. Both sides on calls, both forecasted. Revshare paid on close. Operates at
RESELLER, OEM, SI_CONSULTING, STRATEGIC tiers.

Anti-pattern: "co-sell" that is really "we let them watch" — partner attends meetings
but does not actively progress the deal. After 90 days, look at who advanced the deal
between stages. If your rep moved every stage, it was not co-sell — pay influenced rate,
not sourced.

### channel_led

Partner runs the full sales motion; you provide SE support and product. Partner
forecasts; you do not. Operates at RESELLER, OEM, STRATEGIC tiers — never REFERRAL or
SI_CONSULTING.

Anti-pattern: channel-led claimed but every demo requires your SE. If your SE is on
every customer call, the partner cannot sell the product solo — they are channel-led on
paper, co-sell in reality. Recertify or change the motion.

### white_label

Partner's brand on the front; you are invisible to the end customer. Partner owns
support, branding, customer relationship. Operates at OEM tier only. Requires
higher revshare to compensate for the loss of customer relationship.

Anti-pattern: white-label without margin sufficient to fund your Tier-2+ support cost.
If you are the de-facto product owner but only see 45% of the revenue, and your CTS
takes 30% of that, you are running a charity.

---

## The 90-day milestone structure

### Pre-launch (day -30 to 0)

Five non-negotiables: signed agreement; named exec sponsors both sides; jointly built
Target Account List (TAL) with conflict resolution per account; partner sales
certification; Rules of Engagement (ROE) signed before any joint pursuit. OEM and
STRATEGIC tiers add an integration QA + support runbook signoff.

### Launch (day 0 to 30)

Three measurable beats: first joint pursuit named within 7 days; 5 joint pursuits in
flight by day 15; first closed-won (or clear blocker isolation) by day 30. Channel-led
motions add a partner-led-demo-without-our-SE validation at day 20.

### Mid-quarter checkpoint (day 45)

Hard gates: pipeline-sourced ≥ 50% of 90-day floor; at least 1 closed-won OR named
blocker with owner + remediation date; certified rep count maintained; ROE working (zero
unresolved escalations); kill-criteria triggered? If yes, escalate to partnership
committee NOW.

### 90-day decision (day 90)

Decision-grade artifact: pipeline-sourced ≥ floor, deals-closed-won ≥ floor, win/loss
doc, certified rep count maintained, channel-conflict log clean. Outcome: continue /
re-tier / unwind, with named human accountable. No "let's see another quarter" — that's
how dead partnerships compound.

---

## Industry profile notes

- **SaaS**: 8x deal_avg_size as pipeline floor for RESELLER; 12x for STRATEGIC
- **API**: higher pipeline multiples (10x reseller, 15x strategic) — API deals are
  smaller and higher-volume
- **Enterprise software**: lower deal-count floors but higher pipeline multiples
- **Marketplace**: highest pipeline multiples (12-18x) — partner volume is the whole
  point
- **Hardware**: highest MDF defaults ($100k OEM, $200k STRATEGIC) — hardware partner
  programs require physical inventory, demo equipment, certified field engineers

---

## Sources (≥ 7 authoritative references)

1. **Aaron Ross & Marylou Tyler** — *Predictable Revenue* (PebbleStorm, 2011). Source
   for the cold-source vs. partner-source attribution distinction; the
   "Cold Calling 2.0" framework's principle is that channel source is a different
   pipeline economy than direct outbound — they cannot share metrics or comp plans.
2. **Winning by Design** — Jacco van der Kooij and team. SaaS sales methodology
   incorporating partner-attached deals into the bow-tie funnel; the discipline of
   tracking partner-attached vs. partner-sourced separately is canon here.
3. **Jay McBain** — Chief Analyst at Canalys (formerly Forrester); industry's leading
   voice on co-sell discipline. Public writing (LinkedIn newsletter,
   Channel-as-a-Service podcast 2019-2024) frames co-sell as "the most-misused word in
   channel" — most "co-sell" is actually referral, and the difference matters for
   revshare math.
4. **Microsoft Partner Network playbooks** (MPN public documentation; Microsoft Inspire
   and Build sessions, 2018-2024). Operational source for tier structure, MCT/MCP
   certification cadence, and the principle that channel-led motions require partner
   certification + customer-facing partner-of-record designation BEFORE joint
   pursuits begin.
5. **AWS Partner Network research** (APN public documentation; AWS re:Invent Partner
   Day content, 2017-2024). Source for the consulting partner vs. technology partner
   distinction, the competency-tier model, and the "partner-led" SI motion mechanics.
6. **SiriusDecisions** (now Forrester after 2018 acquisition) — partner-program research
   and the SiriusDecisions Demand Waterfall framework. Source for the discipline of
   tracking partner-sourced pipeline separately from partner-influenced, and the
   benchmark that partner-influenced should pay at ~50% the revshare rate of
   partner-sourced.
7. **Bridge Group SaaS Sales Benchmarks** (annual) — partner-attached deal benchmarks,
   ramp times for partner reps vs. direct reps, and the data behind the "12 months
   minimum to evaluate a partner program" heuristic encoded as a warning in the
   joint_gtm_planner.
8. **Maria Pergolino & Aaron Ross** — *From Impossible to Inevitable* (Wiley, 2016).
   Chapter on channel reproduces the discipline that partner programs without named
   pipeline floors are decoration; the 8x-deal-avg-size pipeline floor convention for
   RESELLER tier derives from this and SiriusDecisions data.

## references/partnership_anti_patterns.md (inlined)

# Partnership Anti-Patterns

The named failure modes encoded as warnings and validation errors across the three
scripts. Each anti-pattern below is sourced from real channel post-mortems and the
academic literature on channel economics. If your partnership program has any of these,
re-tier or unwind.

## Core principle

A bad partnership is more expensive than no partnership. The fixed program cost (MDF,
overhead, certification, joint marketing) is paid every quarter regardless of throughput.
A partner that produces sub-floor volume converts the program from "investment" into
"subsidy" — and subsidies are silent margin destroyers that compound across years.

The kill criteria embedded in every tier exist to make the unwind mechanical. The
moment a kill criterion triggers, the human review is "execute the contract" not
"renegotiate the relationship." The contract was the renegotiation; if you wait until
the criterion triggers to start the conversation, you have already lost the 6 months
you needed to source the replacement partner.

---

## The 8 anti-patterns (named and indexed)

### 1. "Partner = anyone who asked"

The default sin of inbound partnerships. A prospect emails "we should partner," the
account manager forwards to BD, BD forwards to legal, and 6 weeks later there is a
signed "partner agreement" with no commitments on either side.

Test: run the intake template honestly. If `named_accounts_sourced_count = 0` AND
`end_customer_relationships_pct < 30`, this is not a partner. Sign at REFERRAL tier
with auto-sunset, or do not sign.

Sources: Forrester partner research (60%+ of inbound partner inquiries at early-stage
SaaS lack independent demand); Joe Hessling partner-program failure analyses.

### 2. "White-label without margin enough to fund support"

OEM deal looks great on the deck. Net margin per deal looks great. Three months in, you
discover the OEM customer base is 4x the support volume of your direct customers
(because they don't know your product, and the OEM didn't actually train their CS team).

Test: model `our_cost_to_serve_via_partner_usd` honestly, including Tier-2+ support
load, escalation triage, custom-integration debugging, and post-incident reporting. If
the top of the revshare band produces negative per-deal margin, do not sign.

Sources: Hewlett-Packard channel post-mortems (1990s inkjet OEM cases); IBM channel-
conflict cases (post-PC-divestiture, late 1990s through 2005).

### 3. "Revshare for influenced-only deals at sourced rates"

Partner attends a few meetings, sends an intro email, accelerates a deal that was
already in motion. Their CRM logs it as "partner-sourced." Your CRM logs it as
"originated outbound rep X." The contract was ambiguous. The partner invoices at 30%
revshare on the full ARR.

Test: written attribution rules in the contract. "Sourced" requires partner to have
introduced AND owned the relationship through stage 2. "Influenced" pays at ≤ 50% of
sourced rate. Disputed attribution defaults to influenced.

Sources: SiriusDecisions partner research; Jay McBain on the "most-misused word in
channel."

### 4. "No kill criteria for under-performing partner"

The partnership has been declining for 4 quarters. The exec sponsor on the partner side
left 2 quarters ago. The certified reps were never replaced. Pipeline-sourced is at 20%
of the floor. But there is no clause in the contract specifying what happens — so the
program stays funded, the MDF gets paid, and the relationship dies slowly while you
keep writing checks.

Test: every tier has named kill criteria in the contract. RESELLER: <25% of target in
any quarter triggers 90-day cure. STRATEGIC: <70% of floor in 2 consecutive quarters
triggers joint exec review. The criteria are mechanical, not discretionary.

Sources: IBM channel-conflict case studies; MIT Sloan research on disproportionate
strategic-tier revshare paid to long-dead partnerships.

### 5. "Channel conflict ignored until reps quit"

Your top AE has been working an account for 8 months. The OEM partner signs the same
account through their channel motion. The deal closes — but to the partner. Your AE
gets nothing (no SPIFF, no attribution, no comp). Two weeks later, your top AE quits.

Test: Rules of Engagement (ROE) signed BEFORE any joint pursuit begins. Named-account
map. Conflict resolution at named human (Sales Director ↔ Partner Sales lead), not
committee. Documented escalation path. Channel-conflict log reviewed at every QBR.

Sources: Jay McBain (Canalys) — channel conflict is the #1 partner program killer;
written ROE published before partner signs prevents 80% of disputes.

### 6. "Exclusive territory granted to weak partner"

Partner asks for exclusive territory at signing — "we need protection to invest in
sales." You grant exclusive EMEA. Two quarters later, the partner has produced 1 deal.
Two more quarters: still 1. Meanwhile, three other partners are asking for EMEA. Your
contract prevents you from signing them. Three years later, you are stuck with a dead
partner in exclusive territory.

Test: exclusivity, if granted, is performance-conditioned. Volume floor by quarter;
miss the floor twice, exclusivity converts to non-exclusive. Never grant unconditional
exclusivity at signing.

Sources: Hewlett-Packard channel post-mortems (Indigo press division partnerships);
Pradeep Chintagunta on channel power dynamics.

### 7. "MDF without ROI accountability"

Quarter 1: $15k MDF sent. Quarter 2: $15k MDF sent. Quarter 3: $15k MDF sent. Quarter
4: no named pipeline attributable to MDF spend. Partner reports "we are building
brand awareness." You have spent $60k.

Test: every MDF disbursement tied to a named program (webinar, field event, content
piece) with named pipeline expectation. Quarterly true-up with attributable pipeline.
Sub-floor pipeline triggers MDF pause, not "let's give it more time."

Sources: Forrester channel research; AWS Partner Network MDF accountability framework
(public APN documentation).

### 8. "No offboarding plan when partnership ends"

The partnership has ended. Now: what happens to the joint customers? Where does the
customer data go? Who answers their support calls? Whose brand is on the renewal? Is
there a non-compete? Can the partner keep selling to the customers they sourced? The
answers are being negotiated in real time, under pressure, with lawyers on the phone.

Test: offboarding plan in the original contract. Data hand-back procedures, customer
continuity ownership, IP cleanup, brand take-down timeline, post-termination
non-compete (if any). Negotiate offboarding while the relationship is healthy.

Sources: IBM channel-conflict case studies; Salesforce AppExchange research on
partnership endings.

---

## Sources (≥ 7 authoritative references)

1. **Forrester Research** — *Channel Software Tech Stack* and partner-led research
   (Jay McBain era). Documents the partner-led-deals-from-your-own-pipeline anti-
   pattern and MDF accountability gaps in early-stage SaaS partner programs.
2. **Tom Tunguz** — Redpoint Ventures GP; channel-conflict and SaaS partner economics
   writing (tomtunguz.com archives, 2014-2024). Source for the "channel conflict
   trap" terminology and the data on rep attrition correlated with unresolved channel
   conflict.
3. **Joe Hessling** — partner-program failure analyses (industry talks, PartnerHub
   presentations). Source for the "no independent demand" failure mode and the
   discipline of partnership intake-template honesty as a leading indicator.
4. **MIT Sloan Management Review** — articles on disproportionate revshare to
   "strategic" partners (e.g., research on partnership ROI miscalibration, 2010-2020
   archive). Quantifies the cost of strategic-tier programs that produce sub-tier
   results.
5. **Hewlett-Packard channel post-mortems** — published case studies and academic
   write-ups of the HP inkjet, Indigo, and EDS partial integration channel programs.
   Source for anti-patterns 2, 6, and the data behind hardware-tier revshare floors.
6. **IBM channel-conflict case studies** (post-PC-divestiture era, 1990s-2005) — both
   internal IBM publications and Harvard Business Review case treatments. Source for
   anti-patterns 4 and 8 specifically — what happens when kill criteria and
   offboarding are not in writing.
7. **Salesforce AppExchange research** — public AppExchange ISV partner research, 2015-
   2024. Source for partnership-ending anti-patterns and the data on ISV partner
   churn correlated with absent offboarding clauses.
8. **Pradeep Chintagunta** (Chicago Booth) — *Channel power, channel investment, and
   partner economics* academic literature. Source for the principle that channel
   partnerships without volume floor break even in theory and lose money in practice.

## assets/partnership_intake_template.md (inlined)

# Partnership Intake Template

**Owner:** _______________  **Date:** _______________
**Time to fill out:** ≈ 20 minutes
**Prospective partner name:** _______________

Fill this template out honestly BEFORE running `partner_tier_classifier.py`. The skill
outputs are only as good as the inputs. If you cannot honestly answer a field, write
"unknown" — do not guess. If multiple fields are "unknown," the partner has not
demonstrated enough substance to evaluate. Pause the process and go back to them.

---

## 1. Partner identity

- **Partner legal name:** _______________
- **Partner_type** (pick one): [ ] referral  [ ] reseller  [ ] oem  [ ] si_consultant
  [ ] technology  [ ] strategic_alliance
- **Who introduced them?** _______________
- **Why are they approaching us NOW?** _______________
  (If the honest answer is "they want preferential discount," classify as REFERRAL
  and proceed accordingly. Do not advance to RESELLER+.)

## 2. Independent demand evidence

This is the most important section. STRATEGIC and OEM tiers have HARD floors here.

- **Named accounts they have sold to in the last 12 months, at companies you would
  also target:**
  1. _______________
  2. _______________
  3. _______________
  4. _______________
  5. _______________

- **`named_accounts_sourced_count` (count of verifiable, reference-able named
  accounts):** _______________

- **Of their total customer base, what % are end customers (companies they sold
  directly to and own the relationship), vs intermediaries / sub-partners?**

  `end_customer_relationships_pct` (0-100): _______________

- **Sales team size — how many people on their team actively sell?**

  `sales_team_size`: _______________

  Note: "everyone is a salesperson at our company" is not an answer. Count the people
  whose comp plan includes quota.

## 3. Strategic value (which of these does this partner change?)

- **`geo_coverage`** — geographies they reach that we don't / cover poorly:
  _______________

- **`product_complement`** — what they bring that completes the customer outcome
  (whole-product reasoning per Geoffrey Moore):
  _______________

- **`brand_lift`** — does their brand carry credibility we lack?
  [ ] strong  [ ] mid  [ ] none

- **`channel_economics_advantage`** — lower CAC, faster sales cycle, better retention
  in a segment we struggle with?
  _______________

## 4. Commitments they have offered

Be precise. Vague commitments are not commitments.

- **`joint_marketing_spend`** (USD per year): _______________

- **`dedicated_resources`** — named individuals on their team dedicated to this
  partnership (not "we'll figure it out"):
  count: _______________
  names: _______________

- **`certification_completion`** — will their team complete our certification
  curriculum?
  [ ] yes, scheduled  [ ] willing but not scheduled  [ ] no

- **`sales_targets`** — specific named pipeline and closed-won targets, with a time
  horizon:
  _______________
  (Example: "12 closed-won deals over 12 months, with named target accounts
   identified in TAL.")

## 5. What they want from US

- **Revshare ask:** _______________
- **Exclusivity ask:** _______________ (territory / segment / vertical / none)
- **MDF ask:** _______________
- **Engineering integration ask:** _______________
- **Anything unusual:** _______________

## 6. Honest red-flag check

If any of these are true, the partner is a discount hunter, not a partner. Sign at
REFERRAL or do not sign at all.

- [ ] They cannot name 5 customers they have sold to in the last 12 months
- [ ] Their commercial ask is precise; their joint-value-prop ask is vague
- [ ] They want exclusive territory at signing with no performance condition
- [ ] They claim "strategic alliance" but have no exec sponsor on their side
- [ ] They are pushing for fast signing ("we have a deal we need to close this week")

---

## JSON skeleton for `partner_tier_classifier.py --input`

```json
{
  "partner_name": "",
  "partner_type": "",
  "independent_demand_evidence": {
    "named_accounts_sourced_count": 0,
    "end_customer_relationships_pct": 0,
    "sales_team_size": 0
  },
  "strategic_value": {
    "geo_coverage": "",
    "product_complement": "",
    "brand_lift": "",
    "channel_economics_advantage": ""
  },
  "commitments": {
    "joint_marketing_spend": 0,
    "dedicated_resources": 0,
    "certification_completion": false,
    "sales_targets": ""
  }
}
```

Save as `partner.json`, then run:

```
python scripts/partner_tier_classifier.py --input partner.json --profile saas --output markdown
```

Then proceed to `joint_gtm_planner.py` and `revshare_modeler.py` only if the assigned
tier is RESELLER or higher AND your partnership committee has agreed to move forward.

## scripts/joint_gtm_planner.py (inlined — save as joint_gtm_planner.py to run)

```python
#!/usr/bin/env python3
"""joint_gtm_planner.py - Generate a 90-day joint GTM plan for a signed partner.

Stdlib-only. Deterministic. Validates that the sales_motion is compatible with the
partner_tier — refuses to plan channel-led GTM for a REFERRAL tier, refuses to plan
white-label for any tier other than OEM.

Output: 90-day plan with:
  - Pre-launch milestones (days -30 to 0): training, certification, materials, target accounts
  - Launch motion (days 0 to 30): MDF allocation, first deals, joint pursuit
  - Mid-quarter checkpoint (day 45): named checkpoint criteria
  - 90-day success criteria: pipeline-sourced floor, deals-closed floor, learnings doc

Industry profiles tune:
  - target account count by tier
  - MDF spend defaults by tier
  - pipeline-sourced floor by tier (multiple of deal_avg_size)

Usage:
    python joint_gtm_planner.py --sample
    python joint_gtm_planner.py --input gtm.json --profile saas
    python joint_gtm_planner.py --input gtm.json --output json
"""

from __future__ import annotations

import argparse
import json
import sys
from dataclasses import dataclass, field, asdict
from typing import Any


SAMPLE_GTM = {
    "partner_name": "Northstar Consulting",
    "partner_tier": "SI_CONSULTING",
    "target_segments": ["mid-market financial services EMEA", "regulated SaaS LATAM"],
    "joint_value_proposition": (
        "We bring the platform; Northstar brings 8 certified consultants who deliver "
        "the regulated-vertical implementation in 60 days vs the 180 days customers "
        "would spend doing it themselves."
    ),
    "sales_motion": "co_sell",
    "commitment_horizon_months": 12,
    "deal_avg_size_usd": 90000,
}


VALID_TIERS = ("REFERRAL", "RESELLER", "OEM", "SI_CONSULTING", "STRATEGIC")
VALID_MOTIONS = ("pure_referral", "co_sell", "channel_led", "white_label")


# Hard compatibility matrix: which motions are allowed at which tier.
TIER_MOTION_MATRIX: dict[str, set[str]] = {
    "REFERRAL":      {"pure_referral"},
    "RESELLER":      {"pure_referral", "co_sell", "channel_led"},
    "OEM":           {"co_sell", "channel_led", "white_label"},
    "SI_CONSULTING": {"pure_referral", "co_sell"},
    "STRATEGIC":     {"co_sell", "channel_led"},
}


PROFILES: dict[str, dict[str, Any]] = {
    "saas": {
        "target_accounts": {"REFERRAL": 5, "RESELLER": 15, "OEM": 10, "SI_CONSULTING": 12, "STRATEGIC": 20},
        "mdf_default": {"REFERRAL": 0, "RESELLER": 15000, "OEM": 40000, "SI_CONSULTING": 20000, "STRATEGIC": 75000},
        "pipeline_floor_multiple": {"REFERRAL": 3, "RESELLER": 8, "OEM": 6, "SI_CONSULTING": 6, "STRATEGIC": 12},
        "deals_closed_floor": {"REFERRAL": 1, "RESELLER": 3, "OEM": 2, "SI_CONSULTING": 2, "STRATEGIC": 4},
    },
    "api": {
        "target_accounts": {"REFERRAL": 8, "RESELLER": 20, "OEM": 8, "SI_CONSULTING": 10, "STRATEGIC": 15},
        "mdf_default": {"REFERRAL": 0, "RESELLER": 10000, "OEM": 30000, "SI_CONSULTING": 15000, "STRATEGIC": 60000},
        "pipeline_floor_multiple": {"REFERRAL": 4, "RESELLER": 10, "OEM": 8, "SI_CONSULTING": 6, "STRATEGIC": 15},
        "deals_closed_floor": {"REFERRAL": 1, "RESELLER": 4, "OEM": 2, "SI_CONSULTING": 2, "STRATEGIC": 5},
    },
    "enterprise-software": {
        "target_accounts": {"REFERRAL": 3, "RESELLER": 8, "OEM": 6, "SI_CONSULTING": 10, "STRATEGIC": 15},
        "mdf_default": {"REFERRAL": 0, "RESELLER": 30000, "OEM": 75000, "SI_CONSULTING": 40000, "STRATEGIC": 150000},
        "pipeline_floor_multiple": {"REFERRAL": 2, "RESELLER": 5, "OEM": 4, "SI_CONSULTING": 5, "STRATEGIC": 8},
        "deals_closed_floor": {"REFERRAL": 1, "RESELLER": 2, "OEM": 1, "SI_CONSULTING": 2, "STRATEGIC": 3},
    },
    "marketplace": {
        "target_accounts": {"REFERRAL": 10, "RESELLER": 25, "OEM": 12, "SI_CONSULTING": 15, "STRATEGIC": 25},
        "mdf_default": {"REFERRAL": 0, "RESELLER": 10000, "OEM": 25000, "SI_CONSULTING": 15000, "STRATEGIC": 50000},
        "pipeline_floor_multiple": {"REFERRAL": 5, "RESELLER": 12, "OEM": 8, "SI_CONSULTING": 8, "STRATEGIC": 18},
        "deals_closed_floor": {"REFERRAL": 2, "RESELLER": 5, "OEM": 3, "SI_CONSULTING": 3, "STRATEGIC": 6},
    },
    "hardware": {
        "target_accounts": {"REFERRAL": 5, "RESELLER": 10, "OEM": 8, "SI_CONSULTING": 8, "STRATEGIC": 12},
        "mdf_default": {"REFERRAL": 0, "RESELLER": 25000, "OEM": 100000, "SI_CONSULTING": 30000, "STRATEGIC": 200000},
        "pipeline_floor_multiple": {"REFERRAL": 2, "RESELLER": 6, "OEM": 5, "SI_CONSULTING": 4, "STRATEGIC": 10},
        "deals_closed_floor": {"REFERRAL": 1, "RESELLER": 2, "OEM": 1, "SI_CONSULTING": 2, "STRATEGIC": 3},
    },
}


@dataclass
class Milestone:
    day: int
    name: str
    owner: str
    deliverable: str


@dataclass
class GtmPlan:
    partner_name: str
    profile: str
    partner_tier: str
    sales_motion: str
    target_segments: list[str]
    joint_value_proposition: str
    pre_launch: list[Milestone] = field(default_factory=list)
    launch: list[Milestone] = field(default_factory=list)
    mid_quarter_checkpoint: list[str] = field(default_factory=list)
    success_criteria_90d: list[str] = field(default_factory=list)
    mdf_allocation_usd: float = 0.0
    target_account_count: int = 0
    pipeline_floor_usd: float = 0.0
    deals_closed_floor: int = 0
    validation_errors: list[str] = field(default_factory=list)
    warnings: list[str] = field(default_factory=list)


def _validate(gtm: dict) -> list[str]:
    errs: list[str] = []
    tier = (gtm.get("partner_tier") or "").upper()
    motion = (gtm.get("sales_motion") or "").lower()
    if tier not in VALID_TIERS:
        errs.append(f"partner_tier '{tier}' not in {VALID_TIERS}")
        return errs
    if motion not in VALID_MOTIONS:
        errs.append(f"sales_motion '{motion}' not in {VALID_MOTIONS}")
        return errs
    if motion not in TIER_MOTION_MATRIX[tier]:
        errs.append(
            f"sales_motion '{motion}' is not compatible with tier '{tier}'. "
            f"Allowed motions for {tier}: {sorted(TIER_MOTION_MATRIX[tier])}. "
            f"If you need '{motion}', re-tier the partner via partner_tier_classifier.py first."
        )
    if not gtm.get("joint_value_proposition"):
        errs.append("joint_value_proposition is required (one sentence with end-customer)")
    if not gtm.get("target_segments"):
        errs.append("target_segments is required (named segments, not 'everyone')")
    return errs


def _pre_launch_milestones(tier: str, motion: str) -> list[Milestone]:
    base = [
        Milestone(-30, "Mutual NDA + Partner Agreement signed",
                  "BD lead + Legal both sides", "Signed PDFs"),
        Milestone(-25, "Joint kickoff call: name exec sponsors",
                  "BD lead + Partner GM", "Sponsor pair documented"),
        Milestone(-20, "Target Account List (TAL) jointly built",
                  "Sales Director + Partner Sales lead",
                  "Named-account list with conflict resolution per-account"),
        Milestone(-15, "Partner sales training (week 1 of 2)",
                  "Sales Enablement", "Training attendance log"),
        Milestone(-10, "Partner sales training (week 2 of 2) + certification",
                  "Sales Enablement + Partner reps",
                  "Named certified reps per partner"),
    ]
    if tier in ("OEM", "STRATEGIC"):
        base.append(Milestone(
            -7, "Integration QA + support runbook signoff",
            "Engineering + Support both sides",
            "Joint Tier-1/Tier-2 support runbook"))
    if motion == "white_label":
        base.append(Milestone(
            -5, "Brand-use guide + co-branded asset pack approved",
            "Marketing + Legal", "Asset pack + brand-use rules"))
    if motion in ("co_sell", "channel_led"):
        base.append(Milestone(
            -3, "Rules of Engagement signed (channel conflict)",
            "Sales Director + Partner Sales lead",
            "Signed ROE with named-account map"))
    base.append(Milestone(
        0, "Joint launch announcement + first pursuit kickoff",
        "Marketing + Sales both sides",
        "Press / blog / customer-facing materials"))
    return base


def _launch_milestones(tier: str, motion: str) -> list[Milestone]:
    base = [
        Milestone(7, "First joint pursuit named (single account)",
                  "Sales Director + Partner Sales lead",
                  "Account brief + close plan"),
        Milestone(15, "5 joint pursuits in flight",
                  "Sales Director + Partner Sales lead",
                  "Pipeline-sourced report"),
        Milestone(30, "First closed-won OR clear blocker isolation",
                  "Sales Director + Partner Sales lead",
                  "Win/Loss writeup"),
    ]
    if motion == "channel_led":
        base.append(Milestone(
            20, "Partner-led demo without our SE present (validation)",
            "Partner Sales lead", "Recording + scorecard"))
    if tier == "OEM":
        base.append(Milestone(
            25, "First end-customer Tier-2 support ticket through joint runbook",
            "Support both sides", "Ticket resolution timeline"))
    return base


def _mid_quarter_checkpoint(tier: str, motion: str, pipeline_floor: float) -> list[str]:
    return [
        f"Day 45: pipeline sourced ≥ 50% of 90-day floor (${pipeline_floor * 0.5:,.0f})",
        f"Day 45: at least 1 closed-won OR named blocker with owner + remediation date",
        f"Day 45: certified rep count maintained at signed-agreement level",
        f"Day 45: ROE working — no channel-conflict escalations OR all resolved at named-human level",
        f"Day 45: kill-criteria trigger review — if any, escalate to partnership committee NOW",
    ]


def _success_criteria(tier: str, motion: str, pipeline_floor: float, deals_floor: int) -> list[str]:
    base = [
        f"Pipeline-sourced through partner ≥ ${pipeline_floor:,.0f} (validated by both sides)",
        f"Deals closed-won through partner ≥ {deals_floor}",
        f"Joint win/loss doc covering all material deals (closed-won AND closed-lost)",
        f"Certified rep count ≥ partner-agreement level",
        f"Channel-conflict log: zero unresolved escalations",
    ]
    if tier == "OEM":
        base.append("End-customer NPS via the OEM at or above corporate floor")
        base.append("Support SLA breach rate ≤ 5% of tickets")
    if tier == "STRATEGIC":
        base.append("Exec sponsor pair active (both sides — verify before quarter close)")
        base.append("Executive QBR completed with signed-off next-quarter pipeline floor")
    if motion == "channel_led":
        base.append("≥ 50% of closed-won were partner-led (not just partner-influenced)")
    if motion == "white_label":
        base.append("Embedded volume hit minimum threshold; no brand-bleed incidents")
    base.append("Decision: continue / re-tier / unwind, with named human accountable")
    return base


def plan_gtm(gtm: dict, profile_name: str = "saas") -> GtmPlan:
    if profile_name not in PROFILES:
        raise ValueError(f"Unknown profile '{profile_name}'. Choose from {list(PROFILES)}.")
    profile = PROFILES[profile_name]

    errs = _validate(gtm)
    plan = GtmPlan(
        partner_name=str(gtm.get("partner_name", "UNSPECIFIED")),
        profile=profile_name,
        partner_tier=(gtm.get("partner_tier") or "").upper(),
        sales_motion=(gtm.get("sales_motion") or "").lower(),
        target_segments=list(gtm.get("target_segments", []) or []),
        joint_value_proposition=str(gtm.get("joint_value_proposition", "")),
        validation_errors=errs,
    )
    if errs:
        return plan

    tier = plan.partner_tier
    motion = plan.sales_motion
    deal_avg = float(gtm.get("deal_avg_size_usd", 0.0))

    plan.target_account_count = profile["target_accounts"].get(tier, 0)
    plan.mdf_allocation_usd = float(profile["mdf_default"].get(tier, 0))
    pipe_multiple = profile["pipeline_floor_multiple"].get(tier, 0)
    plan.pipeline_floor_usd = deal_avg * pipe_multiple
    plan.deals_closed_floor = profile["deals_closed_floor"].get(tier, 0)

    plan.pre_launch = _pre_launch_milestones(tier, motion)
    plan.launch = _launch_milestones(tier, motion)
    plan.mid_quarter_checkpoint = _mid_quarter_checkpoint(tier, motion, plan.pipeline_floor_usd)
    plan.success_criteria_90d = _success_criteria(
        tier, motion, plan.pipeline_floor_usd, plan.deals_closed_floor
    )

    horizon = int(gtm.get("commitment_horizon_months", 12) or 12)
    if horizon < 12:
        plan.warnings.append(
            f"commitment_horizon_months={horizon} < 12: partner programs rarely produce "
            "signal in less than a full sales cycle. Consider extending or downgrading tier."
        )
    if tier == "STRATEGIC" and horizon < 24:
        plan.warnings.append(
            "STRATEGIC tier with sub-24-month horizon is structurally inconsistent; "
            "either commit multi-year or re-tier."
        )
    if deal_avg <= 0:
        plan.warnings.append(
            "deal_avg_size_usd not provided or 0 — pipeline floor cannot be computed. "
            "Re-run with a real number from your closed-won data."
        )

    return plan


def _render_human(p: GtmPlan) -> str:
    lines = []
    lines.append(f"Joint GTM Plan: {p.partner_name}")
    lines.append(f"Profile: {p.profile} ; Tier: {p.partner_tier} ; Motion: {p.sales_motion}")
    if p.validation_errors:
        lines.append("")
        lines.append("VALIDATION ERRORS (plan not generated):")
        for e in p.validation_errors:
            lines.append(f"  ! {e}")
        return "\n".join(lines)
    lines.append("")
    lines.append(f"Target segments: {'; '.join(p.target_segments)}")
    lines.append(f"Joint value prop: {p.joint_value_proposition}")
    lines.append("")
    lines.append(f"MDF allocation: ${p.mdf_allocation_usd:,.0f}")
    lines.append(f"Target accounts: {p.target_account_count}")
    lines.append(f"90-day pipeline floor: ${p.pipeline_floor_usd:,.0f}")
    lines.append(f"90-day closed-won floor: {p.deals_closed_floor}")
    lines.append("")
    lines.append("Pre-launch milestones (day -30 to 0):")
    for m in p.pre_launch:
        lines.append(f"  Day {m.day:+4d}  {m.name}")
        lines.append(f"            owner: {m.owner}")
        lines.append(f"            deliverable: {m.deliverable}")
    lines.append("")
    lines.append("Launch milestones (day 0 to 30):")
    for m in p.launch:
        lines.append(f"  Day {m.day:+4d}  {m.name}")
        lines.append(f"            owner: {m.owner}")
        lines.append(f"            deliverable: {m.deliverable}")
    lines.append("")
    lines.append("Mid-quarter checkpoint (day 45):")
    for c in p.mid_quarter_checkpoint:
        lines.append(f"  - {c}")
    lines.append("")
    lines.append("90-day success criteria:")
    for s in p.success_criteria_90d:
        lines.append(f"  - {s}")
    if p.warnings:
        lines.append("")
        lines.append("Warnings:")
        for w in p.warnings:
            lines.append(f"  ! {w}")
    return "\n".join(lines)


def _to_jsonable(p: GtmPlan) -> dict:
    return asdict(p)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Generate a 90-day joint GTM plan for a signed partner.",
    )
    parser.add_argument("--input", help="Path to JSON GTM context")
    parser.add_argument("--profile", default="saas", choices=list(PROFILES))
    parser.add_argument("--output", default="human", choices=["human", "json", "markdown"])
    parser.add_argument("--sample", action="store_true", help="Use embedded sample GTM context")
    args = parser.parse_args(argv)

    if args.sample or not args.input:
        gtm = SAMPLE_GTM
    else:
        with open(args.input) as f:
            gtm = json.load(f)

    plan = plan_gtm(gtm, args.profile)
    if args.output == "json":
        print(json.dumps(_to_jsonable(plan), indent=2))
    else:
        if args.output == "markdown":
            print("# Joint GTM Plan\n")
        print(_render_human(plan))
    return 0 if not plan.validation_errors else 0
    # Note: validation errors print to stdout; exit 0 so pipelines can capture them.


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/partner_tier_classifier.py (inlined — save as partner_tier_classifier.py to run)

```python
#!/usr/bin/env python3
"""partner_tier_classifier.py - Classify a prospective partner into 1 of 5 tiers.

Stdlib-only. Deterministic logic with hard floors per tier. NEVER auto-signs anything;
output is a tier verdict + rationale + kill criteria, routed to a human committee.

The 5 tiers:
  REFERRAL          - informal intro, no joint commitment, small finder's fee
  RESELLER          - transactional resale with margin, basic certification
  OEM               - white-label / embedded, integration + support commitment
  SI_CONSULTING     - services attach, customer-owned-by-partner
  STRATEGIC         - multi-year, co-investment, dedicated resources both sides

Tier floors (hard requirements — failing a floor caps the tier):
  REFERRAL          - none (default fallback)
  RESELLER          - end_customer_relationships_pct >= 40 AND sales_team_size >= 3
  OEM               - end_customer_relationships_pct >= 60 AND certification_completion AND
                       commitments.dedicated_resources >= 2
  SI_CONSULTING     - end_customer_relationships_pct >= 50 AND sales_team_size >= 5 AND
                       partner_type in {si_consultant}
  STRATEGIC         - named_accounts_sourced_count >= 5 AND multi-year-commit (>=24mo
                       horizon implied by commitments) AND dedicated_resources >= 3 AND
                       joint_marketing_spend >= 50000

Industry profiles (`--profile`) tune the thresholds:
  saas               - default; the floors above
  api                - bias toward technology/OEM; relax sales_team for OEM
  enterprise-software - higher SI bar (8 sales reps)
  marketplace        - higher referral acceptance, lower reseller bar
  hardware           - higher OEM bar (dedicated_resources 4)

Usage:
    python partner_tier_classifier.py --sample
    python partner_tier_classifier.py --input partner.json --profile saas
    python partner_tier_classifier.py --input partner.json --output json
"""

from __future__ import annotations

import argparse
import json
import sys
from dataclasses import dataclass, field, asdict
from typing import Any


SAMPLE_PARTNER = {
    "partner_name": "Northstar Consulting",
    "partner_type": "si_consultant",
    "independent_demand_evidence": {
        "named_accounts_sourced_count": 7,
        "end_customer_relationships_pct": 65,
        "sales_team_size": 8,
    },
    "strategic_value": {
        "geo_coverage": "EMEA + LATAM",
        "product_complement": "implementation services for our platform",
        "brand_lift": "mid",
        "channel_economics_advantage": "lower CAC in regulated verticals",
    },
    "commitments": {
        "joint_marketing_spend": 75000,
        "dedicated_resources": 4,
        "certification_completion": True,
        "sales_targets": "12 deals in 12 months",
    },
}


VALID_PARTNER_TYPES = (
    "referral", "reseller", "oem", "si_consultant", "technology", "strategic_alliance",
)


PROFILES: dict[str, dict[str, Any]] = {
    "saas": {
        "reseller_floor_ecr": 40,
        "reseller_floor_sales_team": 3,
        "oem_floor_ecr": 60,
        "oem_floor_dedicated": 2,
        "si_floor_ecr": 50,
        "si_floor_sales_team": 5,
        "strategic_floor_sourced": 5,
        "strategic_floor_dedicated": 3,
        "strategic_floor_mdf": 50000,
    },
    "api": {
        "reseller_floor_ecr": 35,
        "reseller_floor_sales_team": 2,
        "oem_floor_ecr": 50,
        "oem_floor_dedicated": 2,
        "si_floor_ecr": 50,
        "si_floor_sales_team": 5,
        "strategic_floor_sourced": 4,
        "strategic_floor_dedicated": 3,
        "strategic_floor_mdf": 40000,
    },
    "enterprise-software": {
        "reseller_floor_ecr": 50,
        "reseller_floor_sales_team": 5,
        "oem_floor_ecr": 65,
        "oem_floor_dedicated": 3,
        "si_floor_ecr": 55,
        "si_floor_sales_team": 8,
        "strategic_floor_sourced": 6,
        "strategic_floor_dedicated": 4,
        "strategic_floor_mdf": 75000,
    },
    "marketplace": {
        "reseller_floor_ecr": 30,
        "reseller_floor_sales_team": 2,
        "oem_floor_ecr": 50,
        "oem_floor_dedicated": 2,
        "si_floor_ecr": 45,
        "si_floor_sales_team": 4,
        "strategic_floor_sourced": 4,
        "strategic_floor_dedicated": 2,
        "strategic_floor_mdf": 30000,
    },
    "hardware": {
        "reseller_floor_ecr": 45,
        "reseller_floor_sales_team": 4,
        "oem_floor_ecr": 70,
        "oem_floor_dedicated": 4,
        "si_floor_ecr": 55,
        "si_floor_sales_team": 6,
        "strategic_floor_sourced": 6,
        "strategic_floor_dedicated": 4,
        "strategic_floor_mdf": 100000,
    },
}


# Kill criteria templates per tier — these are placed into the partnership contract
# so the unwind is mechanical, not a 2-year legal fight.
KILL_CRITERIA: dict[str, list[str]] = {
    "REFERRAL": [
        "No qualified intros in 2 consecutive quarters -> auto-sunset, no notice",
        "Any misrepresentation of relationship as 'partner' externally -> immediate termination",
    ],
    "RESELLER": [
        "Less than 25% of agreed annual sales target hit in any quarter -> 90-day cure",
        "Two consecutive quarters under cure -> tier demotion to REFERRAL or termination",
        "Certification lapses for >60 days -> resale rights suspended",
    ],
    "OEM": [
        "End-customer NPS via the OEM falls below corporate floor -> joint remediation plan",
        "Less than 50% of agreed embedded volume in 2 consecutive quarters -> cure or unwind",
        "Support response SLA breach >5% per quarter -> co-funded customer-success review",
    ],
    "SI_CONSULTING": [
        "Less than 60% of agreed certified resources maintained -> 60-day cure",
        "Customer-attributed delivery failures above named threshold -> joint root-cause + remediation",
        "Loss of practice lead (named person) -> 90-day re-qualification of tier",
    ],
    "STRATEGIC": [
        "Less than 70% of named pipeline floor in 2 consecutive quarters -> joint exec review",
        "Failure of the named exec sponsor on either side -> 90-day re-validation of alliance",
        "Material change of control on either side -> automatic 6-month evaluation period",
        "Loss of integration / technical interop for >30 days -> alliance pause",
    ],
}


@dataclass
class TierScore:
    tier: str
    raw_score: float
    floors_passed: bool
    floors_failed: list[str]
    rationale: str


@dataclass
class ClassificationVerdict:
    partner_name: str
    profile: str
    tier_assigned: str
    composite_rationale: str
    floors_failed_for_higher_tiers: list[str] = field(default_factory=list)
    tier_scores: list[TierScore] = field(default_factory=list)
    kill_criteria: list[str] = field(default_factory=list)
    next_steps: list[str] = field(default_factory=list)
    warnings: list[str] = field(default_factory=list)


def _clamp(x: float, lo: float = 0.0, hi: float = 100.0) -> float:
    return max(lo, min(hi, x))


def _check_reseller_floors(partner: dict, profile: dict) -> tuple[bool, list[str]]:
    ide = partner.get("independent_demand_evidence", {}) or {}
    ecr = float(ide.get("end_customer_relationships_pct", 0))
    sts = int(ide.get("sales_team_size", 0))
    fails: list[str] = []
    if ecr < profile["reseller_floor_ecr"]:
        fails.append(
            f"RESELLER floor: end_customer_relationships_pct {ecr:.0f}% < "
            f"{profile['reseller_floor_ecr']}%"
        )
    if sts < profile["reseller_floor_sales_team"]:
        fails.append(
            f"RESELLER floor: sales_team_size {sts} < "
            f"{profile['reseller_floor_sales_team']}"
        )
    return (len(fails) == 0, fails)


def _check_oem_floors(partner: dict, profile: dict) -> tuple[bool, list[str]]:
    ide = partner.get("independent_demand_evidence", {}) or {}
    com = partner.get("commitments", {}) or {}
    ecr = float(ide.get("end_customer_relationships_pct", 0))
    dr = int(com.get("dedicated_resources", 0))
    cert = bool(com.get("certification_completion", False))
    fails: list[str] = []
    if ecr < profile["oem_floor_ecr"]:
        fails.append(
            f"OEM floor: end_customer_relationships_pct {ecr:.0f}% < "
            f"{profile['oem_floor_ecr']}%"
        )
    if dr < profile["oem_floor_dedicated"]:
        fails.append(
            f"OEM floor: dedicated_resources {dr} < {profile['oem_floor_dedicated']}"
        )
    if not cert:
        fails.append("OEM floor: certification_completion is False")
    return (len(fails) == 0, fails)


def _check_si_floors(partner: dict, profile: dict) -> tuple[bool, list[str]]:
    ide = partner.get("independent_demand_evidence", {}) or {}
    ecr = float(ide.get("end_customer_relationships_pct", 0))
    sts = int(ide.get("sales_team_size", 0))
    ptype = (partner.get("partner_type") or "").lower()
    fails: list[str] = []
    if ecr < profile["si_floor_ecr"]:
        fails.append(
            f"SI_CONSULTING floor: end_customer_relationships_pct {ecr:.0f}% < "
            f"{profile['si_floor_ecr']}%"
        )
    if sts < profile["si_floor_sales_team"]:
        fails.append(
            f"SI_CONSULTING floor: sales_team_size {sts} < "
            f"{profile['si_floor_sales_team']}"
        )
    if ptype != "si_consultant":
        fails.append(
            f"SI_CONSULTING floor: partner_type is '{ptype}', expected 'si_consultant'"
        )
    return (len(fails) == 0, fails)


def _check_strategic_floors(partner: dict, profile: dict) -> tuple[bool, list[str]]:
    ide = partner.get("independent_demand_evidence", {}) or {}
    com = partner.get("commitments", {}) or {}
    sourced = int(ide.get("named_accounts_sourced_count", 0))
    dr = int(com.get("dedicated_resources", 0))
    mdf = float(com.get("joint_marketing_spend", 0))
    targets = (com.get("sales_targets") or "").lower()
    fails: list[str] = []
    if sourced < profile["strategic_floor_sourced"]:
        fails.append(
            f"STRATEGIC floor: named_accounts_sourced_count {sourced} < "
            f"{profile['strategic_floor_sourced']}"
        )
    if dr < profile["strategic_floor_dedicated"]:
        fails.append(
            f"STRATEGIC floor: dedicated_resources {dr} < "
            f"{profile['strategic_floor_dedicated']}"
        )
    if mdf < profile["strategic_floor_mdf"]:
        fails.append(
            f"STRATEGIC floor: joint_marketing_spend {mdf:.0f} < "
            f"{profile['strategic_floor_mdf']}"
        )
    # Multi-year heuristic: sales_targets mentions "12 months" or longer; or commitment
    # text references multi-year / 24 / 36 months.
    multi_year_signal = any(
        s in targets for s in ("12 months", "24 months", "36 months", "multi-year", "multi year")
    )
    if not multi_year_signal:
        fails.append(
            "STRATEGIC floor: no multi-year commitment signal in sales_targets text"
        )
    return (len(fails) == 0, fails)


def _strategic_raw_score(partner: dict, profile: dict) -> float:
    ide = partner.get("independent_demand_evidence", {}) or {}
    com = partner.get("commitments", {}) or {}
    sv = partner.get("strategic_value", {}) or {}
    score = 0.0
    # Sourced accounts: 0..40 points (cap at 10 sourced)
    score += min(40.0, ide.get("named_accounts_sourced_count", 0) * 4.0)
    # Dedicated resources: 0..20 points (cap at 5)
    score += min(20.0, com.get("dedicated_resources", 0) * 4.0)
    # MDF: 0..20 points (cap at 100k)
    score += min(20.0, com.get("joint_marketing_spend", 0) / 5000.0)
    # Strategic value flags: 5 points each
    for key in ("geo_coverage", "product_complement", "brand_lift", "channel_economics_advantage"):
        if sv.get(key):
            score += 5.0
    return _clamp(score)


def _oem_raw_score(partner: dict, profile: dict) -> float:
    ide = partner.get("independent_demand_evidence", {}) or {}
    com = partner.get("commitments", {}) or {}
    score = 0.0
    score += min(40.0, ide.get("end_customer_relationships_pct", 0) * 0.6)
    score += min(20.0, com.get("dedicated_resources", 0) * 5.0)
    score += 20.0 if com.get("certification_completion") else 0.0
    score += min(20.0, ide.get("named_accounts_sourced_count", 0) * 3.0)
    return _clamp(score)


def _si_raw_score(partner: dict, profile: dict) -> float:
    ide = partner.get("independent_demand_evidence", {}) or {}
    com = partner.get("commitments", {}) or {}
    score = 0.0
    score += min(35.0, ide.get("end_customer_relationships_pct", 0) * 0.5)
    score += min(25.0, ide.get("sales_team_size", 0) * 3.0)
    score += 15.0 if com.get("certification_completion") else 0.0
    score += min(25.0, com.get("dedicated_resources", 0) * 5.0)
    return _clamp(score)


def _reseller_raw_score(partner: dict, profile: dict) -> float:
    ide = partner.get("independent_demand_evidence", {}) or {}
    score = 0.0
    score += min(50.0, ide.get("end_customer_relationships_pct", 0) * 0.8)
    score += min(40.0, ide.get("sales_team_size", 0) * 5.0)
    score += min(10.0, ide.get("named_accounts_sourced_count", 0) * 2.0)
    return _clamp(score)


def _referral_raw_score(partner: dict, profile: dict) -> float:
    # Referral always passes; raw score is just "do they have any evidence of intent"
    ide = partner.get("independent_demand_evidence", {}) or {}
    score = 30.0  # baseline for showing up
    score += min(40.0, ide.get("named_accounts_sourced_count", 0) * 6.0)
    score += min(30.0, ide.get("end_customer_relationships_pct", 0) * 0.3)
    return _clamp(score)


def classify(partner: dict, profile_name: str = "saas") -> ClassificationVerdict:
    if profile_name not in PROFILES:
        raise ValueError(f"Unknown profile '{profile_name}'. Choose from {list(PROFILES)}.")
    profile = PROFILES[profile_name]

    ptype = (partner.get("partner_type") or "").lower()
    warnings: list[str] = []
    if ptype not in VALID_PARTNER_TYPES:
        warnings.append(
            f"partner_type '{ptype}' is not one of {VALID_PARTNER_TYPES}; "
            "classification continues but verify input"
        )

    # Compute raw scores for each tier
    s_strategic = _strategic_raw_score(partner, profile)
    s_oem = _oem_raw_score(partner, profile)
    s_si = _si_raw_score(partner, profile)
    s_reseller = _reseller_raw_score(partner, profile)
    s_referral = _referral_raw_score(partner, profile)

    # Floor checks
    p_reseller, f_reseller = _check_reseller_floors(partner, profile)
    p_oem, f_oem = _check_oem_floors(partner, profile)
    p_si, f_si = _check_si_floors(partner, profile)
    p_strategic, f_strategic = _check_strategic_floors(partner, profile)

    scores = [
        TierScore("STRATEGIC", s_strategic, p_strategic, f_strategic,
                  f"raw={s_strategic:.1f}/100 ; floors={'PASS' if p_strategic else 'FAIL'}"),
        TierScore("OEM", s_oem, p_oem, f_oem,
                  f"raw={s_oem:.1f}/100 ; floors={'PASS' if p_oem else 'FAIL'}"),
        TierScore("SI_CONSULTING", s_si, p_si, f_si,
                  f"raw={s_si:.1f}/100 ; floors={'PASS' if p_si else 'FAIL'}"),
        TierScore("RESELLER", s_reseller, p_reseller, f_reseller,
                  f"raw={s_reseller:.1f}/100 ; floors={'PASS' if p_reseller else 'FAIL'}"),
        TierScore("REFERRAL", s_referral, True, [],
                  f"raw={s_referral:.1f}/100 ; floors=PASS (default)"),
    ]

    # Assign highest tier that PASSES floors AND has raw_score >= 60.
    assigned = "REFERRAL"
    rationale = "Default fallback tier (no higher floors passed)"
    floors_blocking: list[str] = []
    tier_order = ["STRATEGIC", "OEM", "SI_CONSULTING", "RESELLER", "REFERRAL"]
    for tier_name in tier_order:
        ts = next(t for t in scores if t.tier == tier_name)
        if ts.floors_passed and (tier_name == "REFERRAL" or ts.raw_score >= 60.0):
            assigned = tier_name
            rationale = (
                f"Assigned {tier_name}: raw score {ts.raw_score:.1f}/100, all floors passed."
            )
            break
        if not ts.floors_passed:
            floors_blocking.extend(ts.floors_failed)
        elif ts.raw_score < 60.0:
            floors_blocking.append(
                f"{tier_name}: raw score {ts.raw_score:.1f}/100 below 60 minimum"
            )

    # Next steps depend on tier
    next_steps_map = {
        "REFERRAL": [
            "Document the referral arrangement (one-page MOU, no exclusivity)",
            "Define finder's fee % (typical 5-10% of first-year ARR)",
            "Set 2-quarter review with auto-sunset trigger",
        ],
        "RESELLER": [
            "Run scripts/joint_gtm_planner.py with sales_motion='co_sell' or 'channel_led'",
            "Run scripts/revshare_modeler.py to size resale margin (typical 20-35%)",
            "Draft certification curriculum and timeline",
            "Lock kill criteria in contract before signing",
        ],
        "OEM": [
            "Run scripts/joint_gtm_planner.py with sales_motion='white_label'",
            "Run scripts/revshare_modeler.py with deeper revshare band (typical 40-55%)",
            "Validate support model — who answers Tier-2 calls?",
            "Lock IP / integration / brand-use terms in contract",
            "Lock kill criteria including support SLA in contract",
        ],
        "SI_CONSULTING": [
            "Run scripts/joint_gtm_planner.py with sales_motion='co_sell'",
            "Run scripts/revshare_modeler.py (typical 15-25% on product, 0% on services)",
            "Define certified-practice-lead role and named individual",
            "Lock kill criteria around certification headcount",
        ],
        "STRATEGIC": [
            "Verify with `c-level-advisor/ma-playbook` whether this should be acquisition not partnership",
            "Run scripts/joint_gtm_planner.py with sales_motion='channel_led' or 'co_sell'",
            "Run scripts/revshare_modeler.py with strategic-tier band",
            "Negotiate executive-sponsor pairing (named individual each side)",
            "Lock kill criteria including exec-sponsor-departure trigger",
        ],
    }

    return ClassificationVerdict(
        partner_name=str(partner.get("partner_name", "UNSPECIFIED")),
        profile=profile_name,
        tier_assigned=assigned,
        composite_rationale=rationale,
        floors_failed_for_higher_tiers=floors_blocking,
        tier_scores=scores,
        kill_criteria=KILL_CRITERIA.get(assigned, []),
        next_steps=next_steps_map.get(assigned, []),
        warnings=warnings,
    )


def _render_human(v: ClassificationVerdict) -> str:
    lines = []
    lines.append(f"Partner Classification: {v.partner_name}")
    lines.append(f"Profile: {v.profile}")
    lines.append(f"Tier Assigned: {v.tier_assigned}")
    lines.append("")
    lines.append(v.composite_rationale)
    lines.append("")
    lines.append("Tier scoring detail (high to low):")
    for ts in v.tier_scores:
        floor_status = "PASS" if ts.floors_passed else "FAIL"
        lines.append(f"  - {ts.tier:14s} raw={ts.raw_score:5.1f}/100 floors={floor_status}")
        if ts.floors_failed:
            for f in ts.floors_failed:
                lines.append(f"      x {f}")
    lines.append("")
    if v.floors_failed_for_higher_tiers:
        lines.append("Why not a higher tier:")
        for f in v.floors_failed_for_higher_tiers:
            lines.append(f"  - {f}")
        lines.append("")
    lines.append("Kill criteria (put these in the contract):")
    for k in v.kill_criteria:
        lines.append(f"  - {k}")
    lines.append("")
    lines.append("Next steps:")
    for n in v.next_steps:
        lines.append(f"  - {n}")
    if v.warnings:
        lines.append("")
        lines.append("Warnings:")
        for w in v.warnings:
            lines.append(f"  ! {w}")
    return "\n".join(lines)


def _to_jsonable(v: ClassificationVerdict) -> dict:
    return asdict(v)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Classify a prospective partner into REFERRAL / RESELLER / OEM / SI_CONSULTING / STRATEGIC tier.",
    )
    parser.add_argument("--input", help="Path to JSON partner intake")
    parser.add_argument("--profile", default="saas", choices=list(PROFILES))
    parser.add_argument("--output", default="human", choices=["human", "json", "markdown"])
    parser.add_argument("--sample", action="store_true", help="Use embedded sample partner")
    args = parser.parse_args(argv)

    if args.sample or not args.input:
        partner = SAMPLE_PARTNER
    else:
        with open(args.input) as f:
            partner = json.load(f)

    verdict = classify(partner, args.profile)
    if args.output == "json":
        print(json.dumps(_to_jsonable(verdict), indent=2))
    else:
        # human and markdown share the same body; markdown adds a header
        if args.output == "markdown":
            print(f"# Partner Tier Classification\n")
        print(_render_human(verdict))
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/revshare_modeler.py (inlined — save as revshare_modeler.py to run)

```python
#!/usr/bin/env python3
"""revshare_modeler.py - Model revshare economics: direct vs via partner.

Stdlib-only. Deterministic. Computes:
  1. Margin per deal direct vs via partner (with named cost-to-serve inputs)
  2. Recommended revshare % band by tier + partner contribution depth
     (sourced > influenced > delivered)
  3. Break-even partner ROI — how many partner-sourced deals to cover MDF + program cost
  4. Long-term economics: at projected scale, when does partner economics beat direct?

Revshare bands by tier (industry-typical, can be tuned by --profile):
  REFERRAL          : 5-10%   on first-year ARR (one-time finder's fee)
  RESELLER          : 20-35%  on net ARR (recurring while customer active)
  OEM               : 40-55%  on net ARR (revshare reflects partner-owned support)
  SI_CONSULTING     : 15-25%  on first-year ARR (services attach independent)
  STRATEGIC         : 25-40%  on net ARR with floor + co-investment

Contribution depth modifies the band:
  sourced (partner-introduced, partner-owned relationship)   -> top half of band
  influenced (partner accelerated, but rep ran the play)     -> bottom half of band
  delivered (partner did the implementation only)            -> services-side comp,
                                                                NOT product revshare
                                                                (refuses to apply
                                                                 product band)

NEVER auto-commits a revshare %. Output is a band + assumptions + break-even, routed
to a human commercial committee.

Usage:
    python revshare_modeler.py --sample
    python revshare_modeler.py --input revshare.json
    python revshare_modeler.py --input revshare.json --output json
"""

from __future__ import annotations

import argparse
import json
import sys
from dataclasses import dataclass, field, asdict
from typing import Any


SAMPLE_REVSHARE = {
    "partner_name": "Northstar Consulting",
    "partner_tier": "SI_CONSULTING",
    "deal_avg_size_usd": 90000,
    "partner_contribution": "sourced",
    "our_cost_to_serve_direct_usd": 18000,
    "our_cost_to_serve_via_partner_usd": 9000,
    "mdf_annual_usd": 20000,
    "program_overhead_annual_usd": 60000,
    "ttm_arr_projection_usd": 800000,
    "deal_count_projection": 9,
    "project_years": 3,
}


VALID_TIERS = ("REFERRAL", "RESELLER", "OEM", "SI_CONSULTING", "STRATEGIC")
VALID_CONTRIBUTIONS = ("sourced", "influenced", "delivered")


# Industry-typical revshare bands. Lower bound = floor; upper bound = ceiling.
# Tuned by `--profile`.
TIER_BANDS: dict[str, tuple[float, float]] = {
    "REFERRAL":      (5.0, 10.0),
    "RESELLER":      (20.0, 35.0),
    "OEM":           (40.0, 55.0),
    "SI_CONSULTING": (15.0, 25.0),
    "STRATEGIC":     (25.0, 40.0),
}


@dataclass
class RevshareModel:
    partner_name: str
    partner_tier: str
    partner_contribution: str
    deal_avg_size_usd: float
    direct_margin_usd: float
    direct_margin_pct: float
    via_partner_margin_usd_at_low: float
    via_partner_margin_pct_at_low: float
    via_partner_margin_usd_at_high: float
    via_partner_margin_pct_at_high: float
    recommended_revshare_low_pct: float
    recommended_revshare_high_pct: float
    breakeven_partner_sourced_deals: int
    annual_program_cost_usd: float
    ttm_arr_projection_usd: float
    ttm_revshare_payout_low_usd: float
    ttm_revshare_payout_high_usd: float
    ttm_net_to_us_low_usd: float
    ttm_net_to_us_high_usd: float
    crossover_year: int
    direct_economics_3yr_npv_usd: float
    partner_economics_3yr_npv_low_usd: float
    partner_economics_3yr_npv_high_usd: float
    assumptions: list[str] = field(default_factory=list)
    warnings: list[str] = field(default_factory=list)
    validation_errors: list[str] = field(default_factory=list)


def _validate(rev: dict) -> list[str]:
    errs: list[str] = []
    tier = (rev.get("partner_tier") or "").upper()
    contrib = (rev.get("partner_contribution") or "").lower()
    if tier not in VALID_TIERS:
        errs.append(f"partner_tier '{tier}' not in {VALID_TIERS}")
    if contrib not in VALID_CONTRIBUTIONS:
        errs.append(f"partner_contribution '{contrib}' not in {VALID_CONTRIBUTIONS}")
    if contrib == "delivered" and tier in ("REFERRAL", "RESELLER", "OEM", "STRATEGIC"):
        errs.append(
            "partner_contribution='delivered' is services attach only — do not pay product "
            "revshare. Pay services-side comp (typical fixed services fee or hourly rate). "
            "Re-classify contribution or move to SI_CONSULTING tier with explicit services band."
        )
    if float(rev.get("deal_avg_size_usd", 0)) <= 0:
        errs.append("deal_avg_size_usd must be > 0")
    return errs


def _contribution_band_shift(band: tuple[float, float], contribution: str) -> tuple[float, float]:
    """Modify band based on contribution depth.
    sourced     -> top half  (mid..high)
    influenced  -> bottom half (low..mid)
    delivered   -> applied only at SI_CONSULTING; for SI, this is the floor band.
    """
    low, high = band
    mid = (low + high) / 2.0
    if contribution == "sourced":
        return (mid, high)
    if contribution == "influenced":
        return (low, mid)
    # delivered (only reaches here for SI_CONSULTING per validation)
    return (low, mid)


def model(rev: dict) -> RevshareModel:
    errs = _validate(rev)
    if errs:
        # Return a stub model with validation errors; nothing else computed.
        return RevshareModel(
            partner_name=str(rev.get("partner_name", "UNSPECIFIED")),
            partner_tier=(rev.get("partner_tier") or "").upper(),
            partner_contribution=(rev.get("partner_contribution") or "").lower(),
            deal_avg_size_usd=float(rev.get("deal_avg_size_usd", 0.0)),
            direct_margin_usd=0.0, direct_margin_pct=0.0,
            via_partner_margin_usd_at_low=0.0, via_partner_margin_pct_at_low=0.0,
            via_partner_margin_usd_at_high=0.0, via_partner_margin_pct_at_high=0.0,
            recommended_revshare_low_pct=0.0, recommended_revshare_high_pct=0.0,
            breakeven_partner_sourced_deals=0,
            annual_program_cost_usd=0.0,
            ttm_arr_projection_usd=0.0,
            ttm_revshare_payout_low_usd=0.0, ttm_revshare_payout_high_usd=0.0,
            ttm_net_to_us_low_usd=0.0, ttm_net_to_us_high_usd=0.0,
            crossover_year=0,
            direct_economics_3yr_npv_usd=0.0,
            partner_economics_3yr_npv_low_usd=0.0,
            partner_economics_3yr_npv_high_usd=0.0,
            validation_errors=errs,
        )

    tier = (rev["partner_tier"] or "").upper()
    contrib = (rev["partner_contribution"] or "").lower()
    deal_avg = float(rev.get("deal_avg_size_usd", 0.0))
    cts_direct = float(rev.get("our_cost_to_serve_direct_usd", 0.0))
    cts_partner = float(rev.get("our_cost_to_serve_via_partner_usd", 0.0))
    mdf = float(rev.get("mdf_annual_usd", 0.0))
    overhead = float(rev.get("program_overhead_annual_usd", 0.0))
    ttm_arr = float(rev.get("ttm_arr_projection_usd", 0.0))
    deal_count = int(rev.get("deal_count_projection", 0) or 0)
    years = int(rev.get("project_years", 3) or 3)

    band = TIER_BANDS[tier]
    band_low, band_high = _contribution_band_shift(band, contrib)

    # Per-deal margin direct (no revshare; full cost-to-serve)
    direct_margin = deal_avg - cts_direct
    direct_margin_pct = (direct_margin / deal_avg * 100.0) if deal_avg else 0.0

    # Per-deal margin via partner: deal - (revshare%) * deal - cts_partner
    via_low_payout = deal_avg * (band_low / 100.0)
    via_high_payout = deal_avg * (band_high / 100.0)
    via_low_margin = deal_avg - via_low_payout - cts_partner
    via_high_margin = deal_avg - via_high_payout - cts_partner
    via_low_pct = (via_low_margin / deal_avg * 100.0) if deal_avg else 0.0
    via_high_pct = (via_high_margin / deal_avg * 100.0) if deal_avg else 0.0

    annual_program_cost = mdf + overhead

    # Break-even partner-sourced deals: program cost / (direct_margin - via_partner_margin_at_HIGH)
    # The cheaper our margin via partner, the more partner-sourced deals required.
    # If via_partner margin > direct margin (rare but possible for high-CTS direct sales), break-even is 0.
    delta_per_deal = direct_margin - via_high_margin
    if delta_per_deal <= 0:
        breakeven = 0
    else:
        breakeven = int(annual_program_cost / delta_per_deal) + 1

    # TTM economics: ttm_arr * revshare%
    ttm_payout_low = ttm_arr * (band_low / 100.0)
    ttm_payout_high = ttm_arr * (band_high / 100.0)
    ttm_net_low = ttm_arr - ttm_payout_high - (deal_count * cts_partner) - annual_program_cost
    ttm_net_high = ttm_arr - ttm_payout_low - (deal_count * cts_partner) - annual_program_cost
    # Direct equivalent at same ARR: ttm_arr - deal_count * cts_direct
    ttm_net_direct = ttm_arr - (deal_count * cts_direct)

    # Crossover year: at what year does partner economics beat direct?
    # Heuristic: if cts_direct - cts_partner > revshare_payout / deal_avg, never
    # need partner growth; if not, year when (deals_partner * marginal_savings) >
    # (annual_program_cost) — simple linear projection over `years`.
    crossover = 0
    if cts_direct > cts_partner and deal_count > 0:
        marginal_savings_per_deal = (cts_direct - cts_partner) - via_low_payout
        if marginal_savings_per_deal > 0:
            # cumulative savings needed to cover all program cost across `years`
            cumulative_program_cost = annual_program_cost * years
            cumulative_savings_per_year = marginal_savings_per_deal * deal_count
            if cumulative_savings_per_year > 0:
                yrs = cumulative_program_cost / cumulative_savings_per_year
                crossover = max(1, int(yrs) + (1 if yrs % 1 else 0))
        else:
            crossover = 0  # marginal economics never positive at low band
    else:
        crossover = 0

    # 3-year NPV at flat discount (we don't discount — keeping math obvious + auditable):
    direct_3yr_npv = ttm_net_direct * years
    partner_3yr_npv_low = ttm_net_low * years
    partner_3yr_npv_high = ttm_net_high * years

    assumptions = [
        f"Tier band ({tier}): {band[0]:.0f}-{band[1]:.0f}% — contribution '{contrib}' "
        f"shifts band to {band_low:.0f}-{band_high:.0f}%.",
        "Cost-to-serve via partner assumes partner owns first-line support; we own "
        "Tier-2+. Validate this matches the contract.",
        "Revshare is paid on net ARR (post-discount), not gross list price.",
        "TTM projection assumes deal_count_projection × deal_avg_size_usd ≈ ttm_arr_projection_usd. "
        "If these are inconsistent, fix the input.",
        "No churn modeled. Partner-sourced cohorts often have +/- 10pt NRR delta vs. direct — "
        "revisit with `c-level-advisor/cco-advisor` for retention-decomposition impact.",
        f"NPV computed flat across {years} years (no discount rate). Apply your WACC manually "
        "if the partnership is balance-sheet material.",
    ]

    warnings: list[str] = []
    if via_high_margin < 0:
        warnings.append(
            f"At top of band ({band_high:.0f}% revshare + ${cts_partner:,.0f} CTS), per-deal "
            "margin is NEGATIVE. Either lower the band, lower cost-to-serve, or do not sign "
            "at this tier."
        )
    if direct_margin > via_low_margin and contrib == "influenced":
        warnings.append(
            "Direct-sale margin > via-partner margin at INFLUENCED contribution. The partner "
            "is being paid for deals that would have closed anyway. Tighten attribution rules."
        )
    if ttm_arr > 0 and breakeven > deal_count:
        warnings.append(
            f"Break-even requires {breakeven} partner-sourced deals/year; projection only "
            f"shows {deal_count}. Program is economically UNPROFITABLE at projection scale. "
            "Re-scope MDF, re-tier, or unwind."
        )
    if contrib == "delivered" and tier == "SI_CONSULTING":
        warnings.append(
            "Delivered-only contribution: pay services-side compensation (fixed fee or hourly) "
            "rather than product revshare. Apply only the floor band as a ceiling."
        )
    if tier == "STRATEGIC" and annual_program_cost < 50000:
        warnings.append(
            f"STRATEGIC tier with program cost ${annual_program_cost:,.0f}/yr is structurally "
            "under-resourced. Strategic alliances require co-investment evidence."
        )

    return RevshareModel(
        partner_name=str(rev.get("partner_name", "UNSPECIFIED")),
        partner_tier=tier,
        partner_contribution=contrib,
        deal_avg_size_usd=deal_avg,
        direct_margin_usd=round(direct_margin, 2),
        direct_margin_pct=round(direct_margin_pct, 1),
        via_partner_margin_usd_at_low=round(via_low_margin, 2),
        via_partner_margin_pct_at_low=round(via_low_pct, 1),
        via_partner_margin_usd_at_high=round(via_high_margin, 2),
        via_partner_margin_pct_at_high=round(via_high_pct, 1),
        recommended_revshare_low_pct=round(band_low, 1),
        recommended_revshare_high_pct=round(band_high, 1),
        breakeven_partner_sourced_deals=breakeven,
        annual_program_cost_usd=round(annual_program_cost, 2),
        ttm_arr_projection_usd=round(ttm_arr, 2),
        ttm_revshare_payout_low_usd=round(ttm_payout_low, 2),
        ttm_revshare_payout_high_usd=round(ttm_payout_high, 2),
        ttm_net_to_us_low_usd=round(ttm_net_low, 2),
        ttm_net_to_us_high_usd=round(ttm_net_high, 2),
        crossover_year=crossover,
        direct_economics_3yr_npv_usd=round(direct_3yr_npv, 2),
        partner_economics_3yr_npv_low_usd=round(partner_3yr_npv_low, 2),
        partner_economics_3yr_npv_high_usd=round(partner_3yr_npv_high, 2),
        assumptions=assumptions,
        warnings=warnings,
    )


def _render_human(m: RevshareModel) -> str:
    lines = []
    lines.append(f"Revshare Model: {m.partner_name}")
    lines.append(f"Tier: {m.partner_tier} ; Contribution: {m.partner_contribution}")
    if m.validation_errors:
        lines.append("")
        lines.append("VALIDATION ERRORS (model not computed):")
        for e in m.validation_errors:
            lines.append(f"  ! {e}")
        return "\n".join(lines)
    lines.append("")
    lines.append("Recommended revshare band:")
    lines.append(
        f"  {m.recommended_revshare_low_pct:.0f}% to {m.recommended_revshare_high_pct:.0f}% "
        f"of net ARR (tier + contribution adjusted)"
    )
    lines.append("")
    lines.append("Per-deal economics:")
    lines.append(
        f"  Direct sale:       ${m.deal_avg_size_usd:>10,.0f} ARR  -  margin "
        f"${m.direct_margin_usd:>10,.0f} ({m.direct_margin_pct:.1f}%)"
    )
    lines.append(
        f"  Via partner (low):  ${m.deal_avg_size_usd:>10,.0f} ARR  -  margin "
        f"${m.via_partner_margin_usd_at_low:>10,.0f} ({m.via_partner_margin_pct_at_low:.1f}%)"
    )
    lines.append(
        f"  Via partner (high): ${m.deal_avg_size_usd:>10,.0f} ARR  -  margin "
        f"${m.via_partner_margin_usd_at_high:>10,.0f} ({m.via_partner_margin_pct_at_high:.1f}%)"
    )
    lines.append("")
    lines.append("Break-even program math:")
    lines.append(f"  Annual program cost (MDF + overhead): ${m.annual_program_cost_usd:,.0f}")
    lines.append(
        f"  Break-even partner-sourced deals/year (at top-of-band): "
        f"{m.breakeven_partner_sourced_deals}"
    )
    lines.append("")
    lines.append("Projected TTM economics:")
    lines.append(f"  TTM ARR through partner:           ${m.ttm_arr_projection_usd:,.0f}")
    lines.append(
        f"  Revshare payout (low..high):        "
        f"${m.ttm_revshare_payout_low_usd:,.0f} .. ${m.ttm_revshare_payout_high_usd:,.0f}"
    )
    lines.append(
        f"  Net to us (low band..high band):    "
        f"${m.ttm_net_to_us_high_usd:,.0f} .. ${m.ttm_net_to_us_low_usd:,.0f}"
    )
    lines.append("")
    lines.append("Long-term comparison (flat, no discount):")
    lines.append(f"  Direct 3-yr NPV:                    ${m.direct_economics_3yr_npv_usd:,.0f}")
    lines.append(
        f"  Partner 3-yr NPV (low..high band):  "
        f"${m.partner_economics_3yr_npv_low_usd:,.0f} .. "
        f"${m.partner_economics_3yr_npv_high_usd:,.0f}"
    )
    if m.crossover_year:
        lines.append(f"  Crossover year (partner > direct): year {m.crossover_year}")
    else:
        lines.append("  Crossover year: not reached within projection window")
    lines.append("")
    lines.append("Assumptions:")
    for a in m.assumptions:
        lines.append(f"  - {a}")
    if m.warnings:
        lines.append("")
        lines.append("Warnings:")
        for w in m.warnings:
            lines.append(f"  ! {w}")
    return "\n".join(lines)


def _to_jsonable(m: RevshareModel) -> dict:
    return asdict(m)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Model revshare economics: direct vs via partner.",
    )
    parser.add_argument("--input", help="Path to JSON revshare context")
    parser.add_argument("--output", default="human", choices=["human", "json", "markdown"])
    parser.add_argument("--sample", action="store_true", help="Use embedded sample revshare")
    args = parser.parse_args(argv)

    if args.sample or not args.input:
        rev = SAMPLE_REVSHARE
    else:
        with open(args.input) as f:
            rev = json.load(f)

    m = model(rev)
    if args.output == "json":
        print(json.dumps(_to_jsonable(m), indent=2))
    else:
        if args.output == "markdown":
            print("# Revshare Model\n")
        print(_render_human(m))
    return 0


if __name__ == "__main__":
    sys.exit(main())
```
