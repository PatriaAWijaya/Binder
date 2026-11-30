---
name: deal-desk
description: "Use before closing a deal that needs a discount beyond AE authority, has a redlined MSA or unclear per-deal economics. Scores it with deal_scorer.py, names approvers with discount_approval_router.py and flags risky terms with terms_redliner.py. Never auto-approves."
license: MIT
metadata:
  version: 2.8.0
  author: claude-code-skills
  tags: [commercial, deal-desk, discount, margin, approval, redline, msa, terms]
  compatible_tools: [claude-code, codex-cli, cursor, antigravity, opencode, gemini-cli]
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `references/contract_landmines.md`
- `references/deal_desk_canon.md`
- `references/discount_economics.md`
- `assets/deal_intake_template.md`
- `scripts/deal_scorer.py`
- `scripts/discount_approval_router.py`
- `scripts/terms_redliner.py`

Save the scripts together in one folder before running them.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.



References to other skills (paths starting with `../` or naming another skill) are left as written; they resolve to that skill's own staged file in the catalog.


# deal-desk

Per-deal review and discount-approval routing. Scores deal margin + risk, routes discount approval to the right human, redlines T&Cs against commercial policy. **Never auto-approves.** Every output is a score plus a routing recommendation to a named human approver.

## Purpose

Deal Desk / RevOps / sales leadership live at the moment between *sales-team-asks-for-discount* and *CFO/CRO/legal-signs*. This skill quantifies the asks and routes them.

Three deterministic tools:

1. the `scripts/deal_scorer.py` section below — Scores a deal 0-100 across 5 dimensions (margin, risk, strategic value, commercial fit, term shape) and assigns one of four verdicts: **APPROVE / REVIEW / ESCALATE / DECLINE** — each tied to a named approver chain.
2. the `scripts/discount_approval_router.py` section below — Maps a discount-percent + deal-size + tier to a named approver chain (AE → Manager → Director → VP → CFO/CRO) with estimated cycle days. Honors industry-tuned policy bands.
3. the `scripts/terms_redliner.py` section below — Detects 10 founder/seller-killer patterns in deal terms (uncapped indemnity, MFN, perpetual license-back, missing DPA, NET-60+, broad non-solicit, etc.) with severity + standard counter + named legal/commercial approver.

## When to use

Invoke this skill when:

- Sales has flagged a discount request above AE authority.
- A customer has returned a redlined MSA and you need triage before routing to legal.
- The deal needs CFO sign-off and you want a defensible margin breakdown.
- An RFP response requires multi-year terms and you need to score the shape.
- A renewal expansion is bundled with a discount and you need to verify policy fit.
- You're building a deal-desk approval queue and need consistent routing.

**Do NOT use this skill to**: author the proposal (use `business-growth/contract-and-proposal-writer`), redesign the discount matrix (use the `commercial-policy` sibling skill), or do deep legal redline of full contract text (use `c-level-advisor/skills/general-counsel-advisor`).

## Workflow

1. **Intake the deal** — Sales/AE fills the `assets/deal_intake_template.md` section below with ARR, term, discount, payment terms, customer tier, strategic flags, and any customer-flagged term redlines (20-min fill-out).
2. **Score margin + risk** — Run the `scripts/deal_scorer.py` section below --input deal.json --profile {saas|enterprise-software|services|marketplace}. Read the composite + per-dimension breakdown + verdict.
3. **Route the discount** — Run the `scripts/discount_approval_router.py` section below --input deal.json --profile <same>. Get the named approver chain + estimated cycle days. Modifiers (enterprise floor, SMB fast-lane) are surfaced explicitly.
4. **Flag the redlines** — Run the `scripts/terms_redliner.py` section below --input deal_terms.json. Get ranked CRITICAL/HIGH/MEDIUM/LOW findings with the counter-language and the approver who must sign each.
5. **Assemble the packet** — Combine the three outputs into a deal-desk review packet. Always include the named approver chain. The packet is **a recommendation**, not an approval.

## Scripts

| Script | Purpose | Industry profiles |
|---|---|---|
| the `scripts/deal_scorer.py` section below | 5-dimension scorecard with verdict + chain | saas, enterprise-software, services, marketplace |
| the `scripts/discount_approval_router.py` section below | Discount % → named approver chain + cycle days | saas, enterprise-software, services, marketplace |
| the `scripts/terms_redliner.py` section below | 10-pattern landmine scanner with counters | n/a (terms-driven) |

All three: stdlib-only, `--help`, `--sample`, `--input <json>`, `--output {human,json}`.

## References

- the `references/deal_desk_canon.md` section below — Deal-desk operating practice: SaaStr playbooks (Jason Lemkin), Winning by Design (van der Kooij + Reichl), Forrester research, RevOps Co-op, OpenView benchmarks, Bridge Group AE comp, Salesforce Deal Desk best practices.
- the `references/discount_economics.md` section below — Discount math + LTV impact: David Skok (For Entrepreneurs), Bessemer State of the Cloud, Tomasz Tunguz, OpenView NRR research, Pacific Crest + KeyBanc SaaS surveys, Insight Partners revenue ops. Includes worked margin math (a 30% discount on an 80% gross-margin product loses 37.5% of margin, not 30%).
- the `references/contract_landmines.md` section below — 10+ named landmine patterns with example counter-language: YC startup library, Robert Klingberg (Founder's Guide to SaaS Agreements), Bowman + Brooke redline guides, IACCM/WorldCC commercial management research, Practical Law contracts library, Bradley Tusk on enterprise contracts, GC100 guidance.

## Assumptions

- The skill assumes the **commercial policy already exists** (discount bands, payment-terms norms, indemnity caps). It applies the policy; it does not design it. See the `commercial-policy` sibling skill for policy design.
- Industry profiles bake in *customary* thresholds. If your company has a documented discount matrix, pass it via `policy_thresholds` in the input JSON to override.
- The terms redliner detects the 10 most common landmines. It is **not** a substitute for General Counsel review on the full contract.
- Scoring weights (margin 30%, risk 20%, strategic 15%, commercial 20%, term 15%) reflect a CFO-leaning bias. RevOps-led shops may want to reweight; the weights are constants at the top of `score_deal()` and are easy to tune.

## Anti-patterns

- **Auto-approving deals.** This skill never says "approved". Every verdict (including `APPROVE`) names the human(s) who must sign. The output is a recommendation.
- **Skipping the redline scan** because the score is high. A high composite with `UNCAPPED_INDEMNITY` is still a DECLINE — critical signals override composite.
- **Using this for legal review of arbitrary contract text.** This skill takes a *structured* terms JSON. For prose redlining, use `c-level-advisor/skills/general-counsel-advisor/scripts/contract_risk_scanner.py`.
- **Treating the discount router as a discount calculator.** It routes a discount the AE/customer has already proposed; it does not calculate the right discount. Pricing logic lives in `commercial/skills/pricing-strategist`.
- **Routing every deal to CFO.** The router stops at the lowest-authority hop that can sign the deal. Over-escalation slows the funnel and trains AEs to over-discount.
- **Hand-editing the chain to skip a hop.** Modifiers (enterprise floor, SMB fast-lane) are explicit; hidden skips defeat the audit trail.

## Distinct from

| Sibling | Scope | Difference |
|---|---|---|
| `commercial/skills/pricing-strategist` | Sets the pricing **model** (per-seat vs usage vs tiered, list prices, packaging) | Operates at the strategy layer — not per deal |
| `business-growth/contract-and-proposal-writer` | **Authors** proposals, SOWs, MSAs | Output is a document; deal-desk is the gate **before** signing |
| `commercial/skills/commercial-policy` (sibling) | Designs the discount matrix and approval thresholds | Deal-desk **applies** that policy to one deal at a time |
| `c-level-advisor/skills/general-counsel-advisor` | Deep legal redline + term-sheet analysis | Operates on full contract prose; deal-desk uses structured terms JSON |
| `c-level-advisor/skills/cfo-advisor` | Burn rate, unit economics, fundraising models | Strategic finance; deal-desk is one-deal granularity |

## Quick examples

```bash
# Score a deal
python3 the `scripts/deal_scorer.py` section below --sample
python3 the `scripts/deal_scorer.py` section below --input my_deal.json --profile enterprise-software

# Route the discount
python3 the `scripts/discount_approval_router.py` section below --sample
python3 the `scripts/discount_approval_router.py` section below --input my_deal.json --profile saas

# Flag the redlines
python3 the `scripts/terms_redliner.py` section below --sample
python3 the `scripts/terms_redliner.py` section below --input my_deal_terms.json --output json
```

The sample (a 28%-discount enterprise SaaS deal with uncapped indemnity + MFN) correctly DECLINEs at 52.7 / 100 composite — the 28% discount destroys 35.9% of the deal's margin dollars under fixed COGS — and routes to AE → Deal Desk → VP Sales → CFO → CRO → General Counsel.

## Forcing-question library (Matt Pocock grill discipline)

Walked one at a time by `/cs-grill-commercial` or the Commercial orchestrator. Recommended answer + canon citation per question. Never bundled.

1. **"What's the gross margin at full discount, AND what does next quarter's pipeline look like at the same terms?"**
   Recommended: model both. Refuse to approve until the AE can articulate the precedent risk.
   Canon: David Skok (For Entrepreneurs — discount math), Tomasz Tunguz benchmarks. Anti-pattern: one 40% precedent reshapes 3 quarters of pipeline.

2. **"Is this discount inside or outside the standard discount matrix?"**
   Recommended: if outside, surface the policy exception explicitly and route to the named exception approver.
   Canon: OpenView discount benchmarks, RevOps Co-op playbooks.

3. **"What's the strategic value beyond ARR — logo, reference, expansion path?"**
   Recommended: require a named, verifiable expansion or reference commitment in writing.
   Canon: SaaStr (Jason Lemkin) on logo discounts; Winning by Design on commitment language.

4. **"Has the customer signed an indemnity cap, a liability cap, and a DPA (if EU data)?"**
   Recommended: required. Uncapped indemnity is a critical-signal override that blocks APPROVE regardless of margin.
   Canon: WorldCC (formerly IACCM) commercial management research, GC100 contract guidance.

5. **"What payment terms — NET-30, NET-45, or NET-60+?"**
   Recommended: prefer NET-30; NET-45+ is a cash flow drag worth quantifying.
   Canon: KeyBanc SaaS Survey, Pacific Crest data — every 15 days of payment terms costs ~2% of effective deal value.

6. **"Is the term multi-year with annual prepay, or annual auto-renew?"**
   Recommended: multi-year prepay > annual prepay > annual auto-renew. Auto-renew without 60-day notice is a redline.
   Canon: Salesforce Deal Desk best practices, OpenView NRR studies.

7. **"Who is the named human approver at each hop of the discount chain?"**
   Recommended: surface the name, not just the role. "VP Sales" is not an approver; "Maria Singh, VP Sales" is.
   Canon: Bridge Group SaaS AE compensation research — named approval reduces precedent drift by 50%+.

Walk depth-first. Lock 1-4 before opening 5-7. After all 7 are answered, invoke the `scripts/deal_scorer.py` section below → the `scripts/discount_approval_router.py` section below → the `scripts/terms_redliner.py` section below in sequence.

## references/contract_landmines.md (inlined)

# Contract Landmines

The 10 founder/seller-killer patterns the `terms_redliner.py` tool detects, with example counter-language for each. This is a triage reference, **not** legal advice — every HIGH/CRITICAL finding must be reviewed by named counsel before signing.

For deep prose-level redline of an actual contract, use `c-level-advisor/skills/general-counsel-advisor/scripts/contract_risk_scanner.py`. The tool in this skill operates on a *structured terms JSON*, which is what the deal desk typically has from the intake template.

## The 10 patterns

### 1. UNCAPPED_INDEMNITY (CRITICAL)

**Trigger**: `indemnity_cap` is `null` or absent.

**Why it matters**: A single indemnity claim can be larger than the entire ARR of the deal — sometimes larger than the company's revenue. Uncapped indemnity is the most common contract risk that destroys early-stage companies.

**Counter-language**:

> "Each party's aggregate liability for indemnification obligations shall not exceed twelve (12) times the monthly subscription fees paid in the twelve (12) months preceding the claim, except for breaches of confidentiality, willful misconduct, or third-party intellectual-property infringement, for which a super-cap of three (3) times annual fees shall apply."

**Approver**: General Counsel + CFO.

### 2. MISSING_DPA_EU_DATA (CRITICAL)

**Trigger**: `eu_data_involved == True` and `dpa_present == False`.

**Why it matters**: GDPR Article 28 mandates a Data Processing Agreement when personal data of EU residents is processed by a service provider. Missing DPA = (a) regulatory exposure under GDPR, (b) immediate audit failure on any SOC 2 or ISO 27001 review, (c) customer escalation to their privacy officer.

**Counter-language**: Attach standard DPA (2021/914 Standard Contractual Clauses, or vendor's own template) as an exhibit. **Do not sign the master agreement until the DPA is countersigned.**

**Approver**: General Counsel + DPO.

### 3. MFN_PRICING (HIGH)

**Trigger**: `mfn_clause_present == True`.

**Why it matters**: Most-Favored-Nation clauses bind the seller to refund the customer (or extend matching terms) if any other customer gets a better price. This freezes pricing innovation: no bundles, no segment pricing, no competitive deals without triggering MFN obligations across the base.

**Counter-language**:

> "Strike Section [X] (Most-Favored-Nation Pricing) in its entirety. If retained, scope to: same SKU, same volume tier, same contract term, same geography, and same industry vertical; and time-bound to twelve (12) months from the Effective Date."

**Approver**: VP Sales + CFO.

### 4. AUTORENEW_LONG_NOTICE (HIGH)

**Trigger**: `auto_renew == True` and `auto_renew_notice_days > 30`.

**Why it matters**: Auto-renewal with a long notice window (60, 90, 120 days) is a classic vendor trap. Customers miss the window and get locked into another full term — but this also goes the other way: as a seller, accepting 60+ day notice on your own auto-renewals gives the buyer asymmetric exit.

**Counter-language**:

> "Either party may provide written notice of non-renewal not less than thirty (30) days prior to the end of the then-current term."

**Approver**: Deal Desk + General Counsel.

### 5. PERPETUAL_LICENSE_BACK (CRITICAL)

**Trigger**: `ip_assignment == "perpetual_license_back"`.

**Why it matters**: A perpetual license-back gives the customer the right to use the vendor's IP **forever**, often royalty-free and surviving termination. This kills the moat — the customer can stop paying and keep using.

**Counter-language**:

> "Customer's license to the Services and Vendor IP is co-terminus with the Subscription Term, field-of-use limited to internal business operations, non-transferable, non-sublicensable, and terminates upon any termination or expiration of this Agreement."

**Approver**: General Counsel + CEO.

### 6. AMBIGUOUS_IP (HIGH)

**Trigger**: `ip_assignment == "ambiguous"`.

**Why it matters**: Ambiguous IP ownership becomes a dispute at acquisition diligence. Buyers will hold back purchase price (or walk) until IP chain-of-title is clarified. Costs weeks of legal time and can break an M&A deal.

**Counter-language**:

> "Vendor retains all right, title, and interest in and to the Services, the Vendor IP, and any improvements, modifications, or derivatives thereof developed in connection with this Agreement. Customer retains all right, title, and interest in Customer Data and in any outputs derived solely from Customer Data."

**Approver**: General Counsel.

### 7. EXCLUSIVITY_UNCOMPENSATED (CRITICAL)

**Trigger**: `exclusivity_clause_present == True` and `exclusivity_compensated == False`.

**Why it matters**: Exclusivity removes the entire competitive segment of the addressable market for no economic benefit. Even *paid* exclusivity needs a kill switch on missed quarterly minimums — otherwise the buyer locks the seller into the segment without performance pressure.

**Counter-language**:

> "Strike exclusivity in its entirety. If retained, exclusivity is contingent on Minimum Guaranteed Spend of $[X] per quarter, payable in advance, and Vendor may terminate exclusivity (while preserving the underlying agreement) upon two consecutive quarters of MGS shortfall."

**Approver**: CRO + General Counsel.

### 8. LONG_PAYMENT_TERMS (HIGH)

**Trigger**: `payment_terms_days > 45`.

**Why it matters**: NET-60/75/90/120 inflates DSO and ties up working capital. A $200K deal on NET-90 is effectively $200K of zero-interest financing extended to the buyer. Material on any deal that's > 10% of cash balance.

**Counter-language**:

> "Payment terms shall be NET-30 from invoice date. Customer may elect NET-15 prepay terms in exchange for a 1.5% prepayment discount. Late payments accrue interest at 1.5% per month or the maximum permitted by law, whichever is lower."

**Approver**: CFO + Deal Desk.

### 9. LOW_LIABILITY_CAP (MEDIUM)

**Trigger**: `liability_cap < 1.0` (multiple of annual fees).

**Why it matters**: When the customer pushes for a sub-1x liability cap, they're usually expecting outsized claims. Don't accept without symmetric protection (mutual cap, both directions).

**Counter-language**:

> "Each party's aggregate liability shall not exceed one (1) times the fees paid by Customer in the twelve (12) months preceding the claim, except for breaches of confidentiality, IP infringement, or willful misconduct, for which a super-cap of three (3) times annual fees shall apply. This cap is mutual and applies to both parties."

**Approver**: General Counsel.

### 10. BROAD_NON_SOLICIT (MEDIUM)

**Trigger**: `non_solicit_years >= 2`.

**Why it matters**: Multi-year non-solicit clauses limit hiring and are increasingly unenforceable in many US jurisdictions (notably California, where they are void as a matter of public policy except in narrow circumstances). Negotiate down.

**Counter-language**:

> "Each party agrees not to solicit for employment any employee of the other party who was directly engaged on the project for a period of twelve (12) months following such employee's last day of engagement on the project. This restriction does not apply to general advertising, solicitation through public job boards, or responses to unsolicited inquiries."

**Approver**: General Counsel + CHRO.

## Sources

1. **Y Combinator — Startup Library** — Sam Altman's and the YC partners' canonical guidance on contracts founders sign. https://www.ycombinator.com/library
2. **Robert Klingberg — *Founder's Guide to SaaS Agreements*** — Practitioner reference on SaaS-specific contract patterns (MSA, DPA, BAA, MNDA).
3. **Bowman + Brooke — Contract Redline Guides** — Defense-side commercial litigation firm's published guides on enterprise contract risk.
4. **IACCM / WorldCC — World Commerce & Contracting Research** — The trade association for commercial contracting; annual surveys of *the most negotiated terms* and *the most disputed terms* in B2B contracts. https://www.worldcc.com/
5. **Practical Law (Thomson Reuters) — Contracts Library** — Standard clause library + redline best practices used by AmLaw 100 firms.
6. **Bradley Tusk — *The Fixer: My Adventures Saving Startups from Death by Politics*** — Practical advice on enterprise contracts, including the patterns that destroy young companies.
7. **GC100 — General Counsel Forum** — Senior in-house counsel from FTSE 100 companies; their guidance on commercial contract risk allocation. https://www.gc100.co.uk/
8. **American Bar Association — *Model Software License Provisions*** — Reference for industry-standard software licensing terms.

## How to use this reference

1. The deal-desk intake template asks the AE to capture the structured terms.
2. `terms_redliner.py --input deal_terms.json` produces a ranked list of detected landmines.
3. Each landmine is mapped to a section in this document with the counter-language and named approver.
4. The deal-desk packet attaches the counter-language so the AE can return to the customer with a defensible position.

Remember: **every CRITICAL or HIGH finding must reach the named approver before the deal closes.** This skill triages; it does not approve.

## references/deal_desk_canon.md (inlined)

# Deal Desk Canon

Operating practice for per-deal review and approval routing in B2B SaaS / enterprise software. Compiled from authoritative deal-desk and revenue-operations sources.

## Why a deal desk exists

The deal desk is the **operational gate between sales and finance/legal**. Its job:

1. **Standardize discount approval** so the same discount-percent always routes the same way.
2. **Defend gross margin** by quantifying the actual margin loss from a proposed discount (not just the discount percent).
3. **Triage commercial terms** so legal review hits only the deals that need it.
4. **Speed up the deals that should be fast** by routing simple deals to AE/Manager authority and reserving CFO/CRO attention for the consequential ones.

Without a deal desk, every above-band deal becomes a 1:1 negotiation between an AE and a finance leader, which is slow, inconsistent, and creates pricing-integrity drift over time.

## Operating tenets

These are the non-negotiables — adopted across every reference cited below.

1. **Never auto-approve.** Even green deals get a named approver. The skill outputs *who must sign*, not *the deal is fine*.
2. **Margin, not discount.** A 30% discount on an 80%-gross-margin product destroys *37.5% of the margin dollars* (COGS is fixed, so every discounted dollar comes straight out of margin) — not 30%. See `discount_economics.md` for the math.
3. **The chain stops at the lowest hop that has authority.** Over-routing trains reps to over-discount because they expect VP attention anyway.
4. **Critical signals override composite.** A high-composite deal with uncapped indemnity is still a DECLINE.
5. **Modifiers must be explicit.** Enterprise floor (large ARR forces VP review) and SMB fast-lane (small deals can skip a hop) are surfaced; hidden adjustments destroy audit trails.
6. **The deal desk is a router, not a salesperson.** It does not negotiate; it routes the negotiation to the named human.
7. **One source of truth per deal.** The intake template is the spec. Re-pricings or term changes create a new intake, not an edit-in-place.

## Standard approval bands (industry-customary)

Default policy (override with `policy_thresholds` in input JSON):

| Discount band | Approver | Typical cycle |
|---|---|---|
| 0% - 15% | AE | same-day |
| 15% - 25% | Sales Manager | 1 business day |
| 25% - 35% | Director of Sales | 2 business days |
| 35% - 50% | VP Sales | 3 business days |
| 50%+ | CFO + CRO | 5+ business days |

Enterprise-software profile shifts bands upward (larger ACVs absorb deeper discounts). Services profile shifts downward (margin-thin). Marketplace profile is tightly capped (take-rate is the lever).

## Tier and ARR modifiers

- **Enterprise floor**: Deals at ARR >= profile threshold force VP-level review even on small discounts. Rationale: the customer is consequential regardless of the discount.
- **SMB fast-lane**: Deals at ARR <= profile threshold can drop one hop (only if discount is within the second band). Rationale: cycle time matters more than marginal margin defense on a $12K deal.

## Sources

1. **SaaStr** — Jason Lemkin's deal-desk playbooks emphasize that the deal desk's primary job is *defending gross margin and pricing integrity*, not just routing discounts. https://www.saastr.com/
2. **Winning by Design** — Jacco van der Kooij + Jason Reichl, *Bowtie Funnel* and *Revenue Architecture*. Establishes that the deal desk owns the gate between Acquisition (sales) and Retention (CS) — bad-term deals cost more in churn than they earn in ARR. https://winningbydesign.com/
3. **Forrester Research** — Deal desk maturity model (4 stages: ad-hoc → formal → strategic → predictive). Most companies hit a wall at stage 2 because they lack the data infrastructure to score deals consistently.
4. **RevOps Co-op** — Community playbooks (operating notes from Iceberg RevOps, Sapphire Ventures, others). Emphasizes that the deal desk is a **routing function**, not an approval function. The named approver is always a human.
5. **OpenView Venture Partners** — *State of the SaaS Sales Org* annual benchmarks. Documents discount-band conventions across stage (seed → growth → late-stage) and shows that median discount creeps up year-over-year unless deal-desk discipline is enforced. https://openviewpartners.com/
6. **Bridge Group SaaS AE Compensation Research** — Annual survey of B2B SaaS AE comp + quota. Establishes that AE discount authority above 15-20% destroys quota attainment math (because the AE under-prices to close).
7. **Salesforce Deal Desk Best Practices** — Internal Salesforce documentation (Trailhead + RevOps blog). Codifies the queue model: every above-AE-authority deal enters a queue with SLA. Aging deals escalate automatically.

## Patterns to surface in any deal-desk review packet

- Composite score with per-dimension breakdown.
- Named approver chain with the hop where the discount lands highlighted.
- Estimated cycle days based on hop count.
- Any CRITICAL signals (uncapped indemnity, MFN, perpetual license-back, missing DPA).
- The standard counter-language for any HIGH/CRITICAL redline.
- A **single explicit statement**: "This is a routing recommendation. The named approvers must sign."

## references/discount_economics.md (inlined)

# Discount Economics

The math of what a discount actually costs. Most sales discounts are described as a list-price reduction; the real impact is on **gross margin** and **LTV**, both of which compound across the customer base over time.

## The fundamental formula

The model is **fixed COGS**: discounting the price does not shrink the cost of delivering the product. At list price P with gross margin G%, COGS = (1 − G/100) × P and stays fixed when the price drops to (1 − D/100) × P. Two numbers follow:

    net_margin_pct = (G - D) / (100 - D) * 100        # post-discount margin %
    margin_dollars_destroyed_pct = D / G * 100        # share of margin $ given up

Every discounted dollar comes straight out of margin dollars — the discount amount IS the margin loss in dollars.

### Worked examples

| List discount | Gross margin | Margin $ destroyed | Net margin % |
|---|---|---|---|
| 10% | 80% | 12.5% | 77.8% |
| 20% | 80% | 25.0% | 75.0% |
| **30%** | **80%** | **37.5%** | **71.4%** |
| 30% | 60% | 50.0% | 42.9% |
| 40% | 80% | 50.0% | 66.7% |
| 50% | 80% | 62.5% | 60.0% |

**A 30% discount on an 80%-gross-margin product destroys 37.5% of the margin dollars** (30/80), even though the margin *percentage* only slips from 80% to 71.4%. The percentage is cosmetic; the dollars fund the P&L.

### Why the conventional shorthand is wrong

People often say "a 30% discount loses 30% of margin." Under fixed COGS that *understates* the damage: the discount cuts revenue by 30% but COGS doesn't move, so the entire discount comes out of margin dollars — 30/80 = **37.5%** of the margin is gone. The lower the starting margin, the worse it gets: the same 30% discount on a 60%-margin business destroys half its margin. This is why the deal scorer's margin dimension penalizes margin-dollar destruction directly, not just the post-discount margin percentage.

## LTV impact

Discount also compounds across multi-year contracts. Because COGS is fixed, every discounted dollar is a lost margin dollar — the gross margin % determines what *fraction* of margin that represents (D/G), not the dollar amount:

    lifetime_margin_loss = (D / 100) * list_arr * (term_months / 12)

For a $200K-list-ARR deal at 30% discount, 24-month term:

    = 0.30 * 200,000 * 2 = $120,000 of gross margin given up
    (= 37.5% of the $320K margin the deal would have carried at 80% GM)

That's $120K of fully-loaded P&L impact for one deal. Across 50 deals/quarter at the same discount and terms, the company signs away $24M/year of contracted gross margin.

## Discount creep

The most-cited dataset (Pacific Crest / KeyBanc SaaS Survey) shows median discount rises ~1.5 pts/year unless the deal desk actively defends pricing. Causes:

1. AE comp on bookings, not margin → AEs discount to close.
2. Multi-year deals trade discount for term length but term length doesn't recover the margin loss if churn risk is non-zero.
3. Competitive deals get matched discounts that then propagate to non-competitive deals via MFN clauses.
4. Renewal discounts (CS giving discount to retain) anchor the next renewal lower.

## When a discount is justified

The deal desk should approve a discount when **at least one** of these is true and quantified:

1. **Strategic logo** — the customer is a reference account that materially shortens future sales cycles. Logo value ≥ discount $.
2. **Expansion lock-in** — the discount is paired with a *multi-year + expansion commitment* that recovers margin over the contract term.
3. **Competitive displacement** — the discount displaces an incumbent and the lifetime ARR > displacement cost.
4. **Cash-acceleration** — payment up-front in exchange for discount, where the cash NPV recovers the margin loss.

The deal scorer's `strategic` dimension flags logo / reference / expansion / renewal explicitly. If none of those are set, a discount above the policy band is presumptively unjustified.

## NRR + discount correlation

OpenView's *State of the SaaS Industry* shows companies with high NRR (≥ 120%) discount less on initial deals than companies with low NRR (≤ 100%). The mechanism: high-NRR companies have a strong expansion motion that they don't need to buy with up-front discount; low-NRR companies discount up-front to compensate for weak expansion.

This is why deal-desk should treat "discount to close" as a leading indicator of NRR weakness, not a one-deal problem.

## Sources

1. **David Skok — For Entrepreneurs** — *SaaS Metrics 2.0* and *The SaaS Business Model*. Canonical treatment of LTV/CAC + the impact of discount on payback period. https://www.forentrepreneurs.com/
2. **Bessemer Venture Partners — State of the Cloud** — Annual report with discount benchmarks by ACV band ($1K, $10K, $100K, $1M+) and stage. https://www.bvp.com/
3. **Tomasz Tunguz — Redpoint** — Multi-year studies on discount-to-close patterns, including the finding that median enterprise SaaS discount sits at 18-22% across the industry. https://tomtunguz.com/
4. **OpenView Venture Partners** — *State of the SaaS Industry* + Expansion Economics research. Documents the NRR-vs-discount correlation. https://openviewpartners.com/
5. **Pacific Crest SaaS Survey** (now KeyBanc Capital Markets) — Annual primary-research survey of B2B SaaS companies. Most-cited dataset for discount benchmarks. https://www.key.com/businesses-institutions/industry-expertise/saas-survey.html
6. **KeyBanc Capital Markets SaaS Survey** — Continuation of Pacific Crest. Annual benchmark for net dollar retention, gross margin, and discount-by-segment.
7. **Insight Partners Revenue Operations Research** — Their PitchBook + portfolio data on discount discipline at growth-stage SaaS. https://www.insightpartners.com/

## Patterns to surface in any margin review

- Pre-discount gross margin and post-discount net margin in **absolute points**, not just percent.
- Lifetime margin given up over the contract term, in dollars.
- Whether the strategic flags justify the discount (logo / reference / expansion / renewal).
- Whether the customer is paying up-front in exchange for the discount (cash NPV).
- Comparison to the company's median deal-discount (drift signal).

## assets/deal_intake_template.md (inlined)

# Deal Intake — Deal Desk Review

**Time to fill out: ~20 minutes.** This is the single source of truth for the deal. Re-pricings or term changes create a *new* intake — do not edit in place.

The structured fields at the bottom (the JSON blocks) feed directly into the three scripts:

- `deal_scorer.py` → consumes the **Deal Scorecard JSON**
- `discount_approval_router.py` → consumes the **Discount Routing JSON**
- `terms_redliner.py` → consumes the **Terms JSON**

---

## 1. Deal identity

| Field | Value |
|---|---|
| Deal ID | `ACME-2026-Q2-117` |
| Customer name | |
| AE / deal owner | |
| Sales engineer (if any) | |
| Date submitted | |
| Target close date | |
| Industry / segment | |

## 2. Commercial summary

| Field | Value |
|---|---|
| ARR (annual recurring revenue, $) | |
| Total contract value (TCV, $) | |
| Term (months) | |
| List price (TCV before discount, $) | |
| Discount (%) | |
| Customer tier | `enterprise` / `mid` / `smb` |
| Industry profile | `saas` / `enterprise-software` / `services` / `marketplace` |

## 3. Margin

| Field | Value |
|---|---|
| Product gross margin (%) | |
| Implementation / onboarding cost ($) | |
| Custom dev / SOW work in scope? | `yes` / `no` |
| If yes — services margin (%) | |

## 4. Strategic flags

Check each that applies. Each flag justifies *some* commercial flexibility but the discount scorer requires at least one for above-band discounts.

- [ ] **Logo** — reference-quality customer name; shortens future sales cycles.
- [ ] **Reference** — customer has agreed (in writing) to act as a reference / case study.
- [ ] **Expansion** — committed expansion plan in the next 12 months (named, quantified).
- [ ] **Renewal** — this is a renewal with multi-year extension.

## 5. Payment shape

| Field | Value |
|---|---|
| Payment terms (days from invoice) | |
| Billing frequency | `annual upfront` / `quarterly` / `monthly` |
| Multi-year discount applied? | `yes` / `no` |
| Up-front payment offered for discount? | `yes` / `no` |

## 6. Terms — customer-flagged redlines

List each clause the customer has flagged or modified. The scripts treat each entry as a risk signal.

1. ...
2. ...
3. ...

## 7. Structured terms (for `terms_redliner.py`)

Fill in the known structured fields:

| Term | Value |
|---|---|
| Auto-renew? | `true` / `false` |
| Auto-renew notice days | |
| Indemnity cap (multiple of fees, or `null` if uncapped) | |
| Liability cap (multiple of annual fees) | |
| DPA present? | `true` / `false` |
| EU personal data involved? | `true` / `false` |
| IP assignment | `vendor` / `customer` / `ambiguous` / `perpetual_license_back` |
| MFN clause present? | `true` / `false` |
| Exclusivity clause present? | `true` / `false` |
| Exclusivity compensated? | `true` / `false` |
| Non-solicit term (years) | |
| Governing law | |
| Vendor home jurisdiction | |

---

## 8. JSON skeletons — paste these into files for the scripts

### Deal Scorecard JSON (`deal.json`)

```json
{
  "deal_id": "ACME-2026-Q2-117",
  "customer_name": "Acme Corp",
  "arr": 240000,
  "term_months": 24,
  "discount_pct": 28.0,
  "payment_terms_days": 60,
  "list_price": 333333,
  "gross_margin_pct": 78.0,
  "customer_tier": "enterprise",
  "strategic_value": {
    "logo": true,
    "reference": false,
    "expansion": true,
    "renewal": false
  },
  "term_redlines": [
    "uncapped indemnity",
    "MFN pricing"
  ]
}
```

Run:

```bash
python3 scripts/deal_scorer.py --input deal.json --profile saas
```

### Discount Routing JSON (`discount.json`)

```json
{
  "deal_id": "ACME-2026-Q2-117",
  "discount_pct": 28.0,
  "deal_size_arr": 240000,
  "customer_tier": "enterprise",
  "policy_thresholds": null
}
```

Run:

```bash
python3 scripts/discount_approval_router.py --input discount.json --profile saas
```

### Terms JSON (`deal_terms.json`)

```json
{
  "deal_id": "ACME-2026-Q2-117",
  "payment_terms_days": 60,
  "auto_renew": true,
  "auto_renew_notice_days": 90,
  "indemnity_cap": null,
  "liability_cap": 1.0,
  "dpa_present": false,
  "eu_data_involved": true,
  "ip_assignment": "ambiguous",
  "mfn_clause_present": true,
  "exclusivity_clause_present": false,
  "exclusivity_compensated": false,
  "non_solicit_years": 3,
  "governing_law": "Delaware",
  "vendor_home_jurisdiction": "Delaware"
}
```

Run:

```bash
python3 scripts/terms_redliner.py --input deal_terms.json
```

---

## 9. Reviewer checklist

Before submitting the intake to the deal desk:

- [ ] All commercial fields populated (no blanks in section 2).
- [ ] Strategic flags reflect *committed*, not hoped-for, value.
- [ ] All customer-flagged redlines listed in section 6.
- [ ] Structured terms in section 7 match the actual marked-up contract.
- [ ] JSON skeletons (section 8) saved to files.

The deal-desk packet that comes back will name the approver(s) who must sign. **The skill never approves the deal itself.**

## scripts/deal_scorer.py (inlined — save as deal_scorer.py to run)

```python
#!/usr/bin/env python3
"""deal_scorer.py - Score an inbound deal across 5 dimensions and route the verdict.

Stdlib-only. NEVER auto-approves. Output is always a numeric breakdown plus a verdict
(APPROVE / REVIEW / ESCALATE / DECLINE) and a NAMED HUMAN APPROVER chain.

The 5 dimensions (each 0-100, weighted into a composite):
  1. margin        - post-discount margin (fixed-COGS) vs target + margin-$ destroyed
  2. risk          - payment terms + redline count + customer tier
  3. strategic     - logo / reference / expansion / renewal value
  4. commercial    - is the discount within the profile policy band
  5. term shape    - multi-year + payment-up-front vs short, NET-60+ tail

Routing rule (intentionally conservative):
  - composite >= 80 and no CRITICAL signals -> APPROVE  (still names the approver)
  - composite 65-79                          -> REVIEW   (Deal Desk + Sales Director)
  - composite 50-64 or 1 CRITICAL            -> ESCALATE (VP Sales + CFO)
  - composite < 50 or 2+ CRITICAL            -> DECLINE  (CRO + CFO must sign off any override)

Usage:
    python deal_scorer.py --sample
    python deal_scorer.py --input deal.json --profile saas
    python deal_scorer.py --input deal.json --output json
"""

from __future__ import annotations

import argparse
import json
import sys
from dataclasses import dataclass, field, asdict
from typing import Any


SAMPLE_DEAL = {
    "deal_id": "ACME-2026-Q2-117",
    "customer_name": "Acme Corp",
    "arr": 240000,
    "term_months": 24,
    "discount_pct": 28.0,
    "payment_terms_days": 60,
    "list_price": 333333,
    "gross_margin_pct": 78.0,
    "customer_tier": "enterprise",
    "strategic_value": {
        "logo": True,
        "reference": False,
        "expansion": True,
        "renewal": False,
    },
    "term_redlines": [
        "uncapped indemnity",
        "MFN pricing",
    ],
}


# Industry profiles tune the target margin floor, acceptable discount band,
# and payment-terms tolerance.
PROFILES: dict[str, dict[str, Any]] = {
    "saas": {
        "target_gross_margin": 75.0,
        "discount_band_pct": 25.0,
        "max_payment_terms_days": 30,
        "preferred_term_months": 24,
    },
    "enterprise-software": {
        "target_gross_margin": 70.0,
        "discount_band_pct": 35.0,
        "max_payment_terms_days": 45,
        "preferred_term_months": 36,
    },
    "services": {
        "target_gross_margin": 45.0,
        "discount_band_pct": 15.0,
        "max_payment_terms_days": 30,
        "preferred_term_months": 12,
    },
    "marketplace": {
        "target_gross_margin": 30.0,
        "discount_band_pct": 10.0,
        "max_payment_terms_days": 14,
        "preferred_term_months": 12,
    },
}


# Routing chain by composite + signals. The skill NEVER says "approved" by itself;
# it names the human(s) who must sign.
APPROVER_CHAIN = {
    "APPROVE":  ["AE", "Deal Desk Analyst", "Sales Director"],
    "REVIEW":   ["AE", "Deal Desk Analyst", "Sales Director", "VP Sales"],
    "ESCALATE": ["AE", "Deal Desk Analyst", "Sales Director", "VP Sales", "CFO", "CRO"],
    "DECLINE":  ["AE", "Deal Desk Analyst", "VP Sales", "CFO", "CRO", "General Counsel"],
}


@dataclass
class DimensionScore:
    name: str
    score: float
    weight: float
    rationale: str


@dataclass
class DealScorecard:
    deal_id: str
    profile: str
    composite_score: float
    verdict: str
    approver_chain: list[str]
    dimensions: list[DimensionScore] = field(default_factory=list)
    critical_signals: list[str] = field(default_factory=list)
    notes: list[str] = field(default_factory=list)


def _clamp(x: float, lo: float = 0.0, hi: float = 100.0) -> float:
    return max(lo, min(hi, x))


def score_margin(deal: dict, profile: dict) -> DimensionScore:
    """Effective margin after discount, compared to profile target.

    Math (fixed-COGS model — COGS does not shrink when you discount the price):
        Price P, gross margin G%  ->  COGS = (1 - G/100) * P, fixed.
        Discounted price = (1 - D/100) * P.
        Post-discount margin %:
            net_margin_pct = (G - D) / (100 - D) * 100
        Share of margin DOLLARS destroyed by the discount:
            margin_dollars_destroyed_pct = D / G * 100
        i.e. a 30% discount on an 80%-margin product leaves a 71.4% margin
        percentage but destroys 37.5% of the margin dollars — every discounted
        dollar comes straight out of margin, because the cost side is fixed.

    Score = min(position score, destruction score):
        - position: 100 if net_margin_pct >= target, sliding to 0 at
          (target - 30 pts)
        - destruction: 100 at 0% of margin dollars destroyed, sliding to 0 at
          50% destroyed (2 pts of score per 1% of margin dollars given up)
    The min() means a high starting margin cannot hide discount damage.
    """
    g = float(deal.get("gross_margin_pct", 0.0))
    d = float(deal.get("discount_pct", 0.0))
    target = profile["target_gross_margin"]

    if g <= 0.0 or d >= 100.0:
        rationale = (
            f"Gross margin {g:.1f}% with {d:.1f}% discount -> no margin left "
            f"(vs profile target {target:.1f}%)"
        )
        return DimensionScore("margin", 0.0, 0.30, rationale)

    net_margin = (g - d) / (100.0 - d) * 100.0
    margin_dollars_destroyed = (d / g) * 100.0

    delta = net_margin - target
    position_score = _clamp(100.0 + (delta / 30.0) * 100.0)
    destruction_score = _clamp(100.0 - 2.0 * margin_dollars_destroyed)
    score = min(position_score, destruction_score)

    rationale = (
        f"Gross margin {g:.1f}% with {d:.1f}% discount -> net margin {net_margin:.1f}% "
        f"vs profile target {target:.1f}% (delta {delta:+.1f} pts); "
        f"{margin_dollars_destroyed:.1f}% of margin dollars destroyed (fixed-COGS)"
    )
    return DimensionScore("margin", round(score, 1), 0.30, rationale)


def score_risk(deal: dict, profile: dict) -> DimensionScore:
    """Risk = payment terms shape + redline count + customer-tier offset."""
    payment_days = int(deal.get("payment_terms_days", 30))
    redlines = deal.get("term_redlines", []) or []
    tier = (deal.get("customer_tier") or "smb").lower()

    # Base score 100, deduct per risk factor.
    score = 100.0
    payment_max = profile["max_payment_terms_days"]
    if payment_days > payment_max:
        over = payment_days - payment_max
        score -= min(40.0, over * 0.8)  # NET-90 vs NET-30 = 48 days over = -38.4

    score -= min(40.0, len(redlines) * 12.0)  # each redline = -12

    # SMB tier on long terms is riskier than enterprise on same terms
    if tier == "smb" and payment_days > 30:
        score -= 10.0
    elif tier == "enterprise" and payment_days <= 45:
        score += 5.0  # enterprise tolerance bump

    score = _clamp(score)
    rationale = (
        f"NET-{payment_days} terms (profile max {payment_max}), "
        f"{len(redlines)} redline(s), tier={tier}"
    )
    return DimensionScore("risk", round(score, 1), 0.20, rationale)


def score_strategic(deal: dict, profile: dict) -> DimensionScore:
    """Strategic value from logo, reference, expansion, renewal flags."""
    sv = deal.get("strategic_value", {}) or {}
    weights = {"logo": 25, "reference": 20, "expansion": 30, "renewal": 25}
    earned = sum(w for k, w in weights.items() if sv.get(k))
    rationale = "Flags: " + ", ".join(k for k in weights if sv.get(k)) if earned else "No strategic flags set"
    return DimensionScore("strategic", float(earned), 0.15, rationale)


def score_commercial(deal: dict, profile: dict) -> DimensionScore:
    """Is the discount within the profile's policy band?"""
    d = float(deal.get("discount_pct", 0.0))
    band = profile["discount_band_pct"]
    if d <= band:
        # Within band, score linearly from 100 (no discount) to 80 (band edge)
        score = 100.0 - (d / band) * 20.0
        rationale = f"Discount {d:.1f}% within policy band <= {band:.1f}%"
    else:
        over = d - band
        # Drop 6 points per percentage over band, floor 0
        score = max(0.0, 80.0 - over * 6.0)
        rationale = f"Discount {d:.1f}% EXCEEDS policy band {band:.1f}% by {over:.1f} pts"
    return DimensionScore("commercial", round(score, 1), 0.20, rationale)


def score_term_shape(deal: dict, profile: dict) -> DimensionScore:
    """Term length vs preferred + payment up front."""
    term_months = int(deal.get("term_months", 12))
    preferred = profile["preferred_term_months"]
    payment_days = int(deal.get("payment_terms_days", 30))

    # Length component: 100 if >= preferred, sliding to 40 at half-preferred, floor 30
    if term_months >= preferred:
        length = 100.0
    elif term_months <= preferred / 2:
        length = 30.0
    else:
        length = 30.0 + ((term_months - preferred / 2) / (preferred / 2)) * 70.0

    # Payment component: NET-30 or shorter = 100, NET-60 = 70, NET-90+ = 40
    if payment_days <= 30:
        pay = 100.0
    elif payment_days <= 60:
        pay = 70.0
    elif payment_days <= 90:
        pay = 40.0
    else:
        pay = 20.0

    score = 0.6 * length + 0.4 * pay
    rationale = (
        f"{term_months}-mo term (preferred {preferred}), NET-{payment_days} payment "
        f"-> length={length:.0f}, payment={pay:.0f}"
    )
    return DimensionScore("term_shape", round(score, 1), 0.15, rationale)


def _detect_critical_signals(deal: dict, dims: list[DimensionScore]) -> list[str]:
    sigs: list[str] = []
    redlines = [r.lower() for r in deal.get("term_redlines", []) or []]
    critical_terms = (
        "uncapped indemnity",
        "uncapped liability",
        "mfn",
        "most-favored-nation",
        "perpetual license-back",
        "exclusivity",
    )
    for r in redlines:
        if any(ct in r for ct in critical_terms):
            sigs.append(f"critical redline: {r}")
    # margin dimension below 30 is a critical economic signal on any profile
    # (net margin deep below target, or >35% of margin dollars destroyed)
    for d in dims:
        if d.name == "margin" and d.score < 30.0:
            sigs.append(
                "margin critically impaired (deep below target or >35% of "
                "margin dollars destroyed)"
            )
        if d.name == "commercial" and d.score < 30.0:
            sigs.append("discount far outside policy band")
    return sigs


def _verdict(composite: float, criticals: list[str]) -> str:
    n_crit = len(criticals)
    if n_crit >= 2 or composite < 50.0:
        return "DECLINE"
    if n_crit == 1 or composite < 65.0:
        return "ESCALATE"
    if composite < 80.0:
        return "REVIEW"
    return "APPROVE"


def score_deal(deal: dict, profile_name: str = "saas") -> DealScorecard:
    if profile_name not in PROFILES:
        raise ValueError(f"Unknown profile '{profile_name}'. Choose from {list(PROFILES)}.")
    profile = PROFILES[profile_name]

    dims = [
        score_margin(deal, profile),
        score_risk(deal, profile),
        score_strategic(deal, profile),
        score_commercial(deal, profile),
        score_term_shape(deal, profile),
    ]
    composite = sum(d.score * d.weight for d in dims)
    criticals = _detect_critical_signals(deal, dims)
    verdict = _verdict(composite, criticals)

    notes = [
        "This skill does NOT auto-approve. The approver chain below is who must sign.",
        f"Composite is weighted: margin 30, risk 20, strategic 15, commercial 20, term 15.",
    ]
    if criticals:
        notes.append(f"{len(criticals)} critical signal(s) detected; cannot APPROVE.")

    return DealScorecard(
        deal_id=str(deal.get("deal_id", "UNSPECIFIED")),
        profile=profile_name,
        composite_score=round(composite, 1),
        verdict=verdict,
        approver_chain=APPROVER_CHAIN[verdict],
        dimensions=dims,
        critical_signals=criticals,
        notes=notes,
    )


def _render_human(card: DealScorecard) -> str:
    lines = []
    lines.append(f"Deal Scorecard: {card.deal_id}")
    lines.append(f"Profile: {card.profile}")
    lines.append(f"Composite Score: {card.composite_score}/100")
    lines.append(f"Verdict: {card.verdict}")
    lines.append("")
    lines.append("Dimension breakdown:")
    for d in card.dimensions:
        lines.append(f"  - {d.name:10s} {d.score:5.1f}  (weight {d.weight:.2f})")
        lines.append(f"      {d.rationale}")
    lines.append("")
    if card.critical_signals:
        lines.append("Critical signals:")
        for s in card.critical_signals:
            lines.append(f"  ! {s}")
        lines.append("")
    lines.append("Approver chain (named humans who must sign):")
    lines.append("  " + " -> ".join(card.approver_chain))
    lines.append("")
    for n in card.notes:
        lines.append(f"note: {n}")
    return "\n".join(lines)


def _to_jsonable(card: DealScorecard) -> dict:
    d = asdict(card)
    return d


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Score a deal across 5 dimensions and route to a named approver.",
    )
    parser.add_argument("--input", help="Path to JSON deal context")
    parser.add_argument("--profile", default="saas", choices=list(PROFILES))
    parser.add_argument("--output", default="human", choices=["human", "json"])
    parser.add_argument("--sample", action="store_true", help="Use embedded sample deal")
    args = parser.parse_args(argv)

    if args.sample or not args.input:
        deal = SAMPLE_DEAL
    else:
        with open(args.input) as f:
            deal = json.load(f)

    card = score_deal(deal, args.profile)
    if args.output == "json":
        print(json.dumps(_to_jsonable(card), indent=2))
    else:
        print(_render_human(card))
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/discount_approval_router.py (inlined — save as discount_approval_router.py to run)

```python
#!/usr/bin/env python3
"""discount_approval_router.py - Route a discount request to the right human(s).

Stdlib-only. Outputs the NAMED APPROVER CHAIN, the hop where this deal lands,
and an estimated approval-cycle in business days. The skill never says "approved" —
only "routes to <person>".

Default policy bands (industry-customary, can be overridden in input JSON):
   0% -  15%   AE-approved
  15% -  25%   Sales Manager
  25% -  35%   Director of Sales
  35% -  50%   VP Sales
  50% +        CFO / CRO

Deal-size and tier modifiers nudge the chain (e.g. enterprise deal > $500K ARR
ALWAYS requires VP review even at 10% discount; SMB deal < $25K ARR may stop
one hop earlier for speed).

Usage:
    python discount_approval_router.py --sample
    python discount_approval_router.py --input deal.json --profile saas
    python discount_approval_router.py --input deal.json --output json
"""

from __future__ import annotations

import argparse
import json
import sys
from dataclasses import dataclass, asdict, field
from typing import Any


SAMPLE_INPUT = {
    "deal_id": "ACME-2026-Q2-117",
    "discount_pct": 32.0,
    "deal_size_arr": 240000,
    "customer_tier": "enterprise",
    "policy_thresholds": None,  # use defaults
}


DEFAULT_BANDS = [
    {"max_pct": 15.0, "approver": "AE",                 "days": 0},
    {"max_pct": 25.0, "approver": "Sales Manager",      "days": 1},
    {"max_pct": 35.0, "approver": "Director of Sales",  "days": 2},
    {"max_pct": 50.0, "approver": "VP Sales",           "days": 3},
    {"max_pct": 100.1, "approver": "CFO + CRO",         "days": 5},
]


PROFILES: dict[str, dict[str, Any]] = {
    "saas": {
        "bands": DEFAULT_BANDS,
        "enterprise_floor_approver": "VP Sales",
        "enterprise_floor_arr": 500000,
        "smb_fast_lane_arr": 25000,
    },
    "enterprise-software": {
        # Larger ACVs absorb deeper discounts; bands shift up
        "bands": [
            {"max_pct": 20.0, "approver": "AE",                 "days": 0},
            {"max_pct": 30.0, "approver": "Sales Manager",      "days": 1},
            {"max_pct": 40.0, "approver": "Director of Sales",  "days": 2},
            {"max_pct": 55.0, "approver": "VP Sales",           "days": 4},
            {"max_pct": 100.1, "approver": "CFO + CRO",         "days": 7},
        ],
        "enterprise_floor_approver": "VP Sales",
        "enterprise_floor_arr": 1000000,
        "smb_fast_lane_arr": 50000,
    },
    "services": {
        # Margin-thin: even small discounts go up the chain fast
        "bands": [
            {"max_pct": 5.0,  "approver": "AE",                 "days": 0},
            {"max_pct": 12.0, "approver": "Sales Manager",      "days": 1},
            {"max_pct": 20.0, "approver": "Director of Sales",  "days": 2},
            {"max_pct": 30.0, "approver": "VP Services",        "days": 3},
            {"max_pct": 100.1, "approver": "CFO + COO",         "days": 5},
        ],
        "enterprise_floor_approver": "VP Services",
        "enterprise_floor_arr": 250000,
        "smb_fast_lane_arr": 10000,
    },
    "marketplace": {
        # Take-rate is the lever; explicit discounts are rare and tightly capped
        "bands": [
            {"max_pct": 3.0,  "approver": "AE",                 "days": 0},
            {"max_pct": 8.0,  "approver": "Sales Manager",      "days": 1},
            {"max_pct": 15.0, "approver": "Director of Sales",  "days": 2},
            {"max_pct": 25.0, "approver": "VP Sales",           "days": 3},
            {"max_pct": 100.1, "approver": "CFO + CRO",         "days": 7},
        ],
        "enterprise_floor_approver": "VP Sales",
        "enterprise_floor_arr": 500000,
        "smb_fast_lane_arr": 15000,
    },
}


@dataclass
class RoutingResult:
    deal_id: str
    profile: str
    discount_pct: float
    deal_size_arr: float
    customer_tier: str
    landing_approver: str
    approver_chain: list[str] = field(default_factory=list)
    estimated_cycle_days: int = 0
    modifiers_applied: list[str] = field(default_factory=list)
    notes: list[str] = field(default_factory=list)


def _bands_for(deal: dict, profile: dict) -> list[dict]:
    """Allow caller to override via deal.policy_thresholds; else use profile."""
    custom = deal.get("policy_thresholds")
    if custom:
        # Expect list of {max_pct, approver, days} dicts; light validation
        out = []
        for b in custom:
            out.append({
                "max_pct": float(b["max_pct"]),
                "approver": str(b["approver"]),
                "days": int(b.get("days", 2)),
            })
        return sorted(out, key=lambda x: x["max_pct"])
    return profile["bands"]


def route_discount(deal: dict, profile_name: str = "saas") -> RoutingResult:
    if profile_name not in PROFILES:
        raise ValueError(f"Unknown profile '{profile_name}'. Choose from {list(PROFILES)}.")
    profile = PROFILES[profile_name]
    bands = _bands_for(deal, profile)

    pct = float(deal.get("discount_pct", 0.0))
    arr = float(deal.get("deal_size_arr", 0.0))
    tier = (deal.get("customer_tier") or "mid").lower()

    # Find the landing band
    landing = bands[-1]
    for b in bands:
        if pct <= b["max_pct"]:
            landing = b
            break

    chain: list[str] = []
    days = 0
    for b in bands:
        chain.append(b["approver"])
        days += b["days"]
        if b is landing:
            break

    modifiers: list[str] = []

    # Enterprise floor: large ARR forces VP-level review even on small discounts
    if tier == "enterprise" and arr >= profile["enterprise_floor_arr"]:
        floor = profile["enterprise_floor_approver"]
        if floor not in chain:
            # Insert before any role above it; simplest is append + dedupe
            chain.append(floor)
            modifiers.append(
                f"enterprise floor: ARR ${arr:,.0f} >= ${profile['enterprise_floor_arr']:,} "
                f"forces {floor} review"
            )
            days += 2

    # SMB fast-lane: small deals can stop one hop early IF discount <= second-band cap
    if (
        tier == "smb"
        and arr <= profile["smb_fast_lane_arr"]
        and len(chain) > 2
        and pct <= bands[1]["max_pct"]
    ):
        dropped = chain.pop()
        modifiers.append(
            f"SMB fast-lane: ARR ${arr:,.0f} <= ${profile['smb_fast_lane_arr']:,} "
            f"drops {dropped} from chain"
        )
        days = max(0, days - 1)

    # Dedup chain while preserving order
    seen: set[str] = set()
    ordered = []
    for a in chain:
        if a not in seen:
            ordered.append(a)
            seen.add(a)
    chain = ordered

    notes = [
        "This is a routing recommendation. The skill does NOT approve.",
        f"Discount {pct:.1f}% landed in the '{landing['approver']}' band "
        f"(<= {landing['max_pct']:.1f}%).",
    ]
    if pct > 50.0:
        notes.append("Discount > 50%: CFO/CRO MUST sign and Finance should re-run unit economics.")

    return RoutingResult(
        deal_id=str(deal.get("deal_id", "UNSPECIFIED")),
        profile=profile_name,
        discount_pct=pct,
        deal_size_arr=arr,
        customer_tier=tier,
        landing_approver=landing["approver"],
        approver_chain=chain,
        estimated_cycle_days=days,
        modifiers_applied=modifiers,
        notes=notes,
    )


def _render_human(r: RoutingResult) -> str:
    lines = []
    lines.append(f"Discount Routing: {r.deal_id}")
    lines.append(f"Profile: {r.profile}")
    lines.append(f"Discount: {r.discount_pct:.1f}%   ARR: ${r.deal_size_arr:,.0f}   Tier: {r.customer_tier}")
    lines.append("")
    lines.append("Approver chain (hops in order):")
    for i, a in enumerate(r.approver_chain, start=1):
        marker = "  <-- discount lands here" if a == r.landing_approver else ""
        lines.append(f"  {i}. {a}{marker}")
    lines.append("")
    lines.append(f"Estimated approval cycle: {r.estimated_cycle_days} business day(s)")
    if r.modifiers_applied:
        lines.append("")
        lines.append("Modifiers applied:")
        for m in r.modifiers_applied:
            lines.append(f"  * {m}")
    lines.append("")
    for n in r.notes:
        lines.append(f"note: {n}")
    return "\n".join(lines)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Route a discount request to the right named approver(s).",
    )
    parser.add_argument("--input", help="Path to JSON request")
    parser.add_argument("--profile", default="saas", choices=list(PROFILES))
    parser.add_argument("--output", default="human", choices=["human", "json"])
    parser.add_argument("--sample", action="store_true")
    args = parser.parse_args(argv)

    if args.sample or not args.input:
        deal = SAMPLE_INPUT
    else:
        with open(args.input) as f:
            deal = json.load(f)

    result = route_discount(deal, args.profile)
    if args.output == "json":
        print(json.dumps(asdict(result), indent=2))
    else:
        print(_render_human(result))
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/terms_redliner.py (inlined — save as terms_redliner.py to run)

```python
#!/usr/bin/env python3
"""terms_redliner.py - Detect commercial-contract landmines in a deal's terms.

Stdlib-only. Takes a JSON description of the deal's terms (NOT the full contract
text — for full text scanning, see c-level-advisor/skills/general-counsel-advisor/
scripts/contract_risk_scanner.py).

Detects 10 founder/seller-killer patterns and emits a RANKED REDLINE LIST with:
  - severity        CRITICAL | HIGH | MEDIUM | LOW
  - the standard counter-language
  - the NAMED legal/commercial approver (no auto-approval; everything routes)

The skill never says the deal is fine on terms; it only outputs which clauses
need human sign-off and by whom.

Usage:
    python terms_redliner.py --sample
    python terms_redliner.py --input deal_terms.json
    python terms_redliner.py --input deal_terms.json --output json
"""

from __future__ import annotations

import argparse
import json
import sys
from dataclasses import dataclass, asdict, field


SAMPLE_TERMS = {
    "deal_id": "ACME-2026-Q2-117",
    "payment_terms_days": 75,
    "auto_renew": True,
    "auto_renew_notice_days": 90,
    "indemnity_cap": None,            # None = uncapped
    "liability_cap": 1.0,             # multiplier on annual fees (1x = standard)
    "dpa_present": False,
    "eu_data_involved": True,
    "ip_assignment": "ambiguous",     # "customer" | "vendor" | "ambiguous" | "perpetual_license_back"
    "mfn_clause_present": True,
    "exclusivity_clause_present": False,
    "exclusivity_compensated": False,
    "non_solicit_years": 3,
    "governing_law": "Delaware",
    "vendor_home_jurisdiction": "Delaware",
}


SEVERITY_RANK = {"CRITICAL": 0, "HIGH": 1, "MEDIUM": 2, "LOW": 3}


@dataclass
class Redline:
    rule_id: str
    severity: str
    title: str
    why_it_matters: str
    standard_counter: str
    approver: str


def _rules() -> list[dict]:
    """Each rule: id, severity, title, predicate(terms), why, counter, approver."""
    return [
        {
            "id": "UNCAPPED_INDEMNITY",
            "severity": "CRITICAL",
            "title": "Uncapped indemnity exposure",
            "predicate": lambda t: t.get("indemnity_cap") is None,
            "why": (
                "Uncapped indemnity is the single biggest founder-killer in commercial "
                "contracts. A breach claim can wipe out the company."
            ),
            "counter": (
                "Cap indemnity at 12x monthly fees OR mutual cap; carve out only IP "
                "infringement and gross-negligence/willful-misconduct."
            ),
            "approver": "General Counsel + CFO",
        },
        {
            "id": "MISSING_DPA_EU_DATA",
            "severity": "CRITICAL",
            "title": "EU personal data flows but no DPA",
            "predicate": lambda t: t.get("eu_data_involved") and not t.get("dpa_present"),
            "why": (
                "GDPR Art. 28 requires a DPA when personal data of EU residents is "
                "processed. Missing DPA = regulatory exposure + customer audit fail."
            ),
            "counter": (
                "Attach standard DPA (SCC 2021/914 or your template) and confirm "
                "sub-processor list. Block close until DPA is countersigned."
            ),
            "approver": "General Counsel + DPO",
        },
        {
            "id": "MFN_PRICING",
            "severity": "HIGH",
            "title": "Most-Favored-Nation pricing clause present",
            "predicate": lambda t: bool(t.get("mfn_clause_present")),
            "why": (
                "MFN binds you to refund any customer whose price drops below this one. "
                "Limits future flexibility on bundles, segments, and competitive deals."
            ),
            "counter": (
                "Strike MFN entirely. If counterparty insists, narrow to 'same SKU, "
                "same volume, same term, same geography' and time-bound to 12 months."
            ),
            "approver": "VP Sales + CFO",
        },
        {
            "id": "AUTORENEW_LONG_NOTICE",
            "severity": "HIGH",
            "title": "Auto-renew with notice window > 30 days",
            "predicate": lambda t: (
                t.get("auto_renew") and int(t.get("auto_renew_notice_days") or 0) > 30
            ),
            "why": (
                "Long notice windows on auto-renew are a classic trap: easy to miss, "
                "and locks you into another full term. Especially painful on multi-year."
            ),
            "counter": (
                "Reduce notice to 30 days OR require affirmative re-signature each term."
            ),
            "approver": "Deal Desk + General Counsel",
        },
        {
            "id": "PERPETUAL_LICENSE_BACK",
            "severity": "CRITICAL",
            "title": "Perpetual license-back of IP to customer",
            "predicate": lambda t: t.get("ip_assignment") == "perpetual_license_back",
            "why": (
                "Perpetual license-back gives the customer rights to use your IP "
                "forever, often royalty-free, surviving termination. Kills moat."
            ),
            "counter": (
                "Convert to time-bounded license tied to subscription term, "
                "field-of-use restricted, no transferability."
            ),
            "approver": "General Counsel + CEO",
        },
        {
            "id": "AMBIGUOUS_IP",
            "severity": "HIGH",
            "title": "IP ownership ambiguous",
            "predicate": lambda t: t.get("ip_assignment") == "ambiguous",
            "why": (
                "Ambiguous IP becomes a dispute at acquisition diligence. Costs "
                "weeks of legal review and can break a deal."
            ),
            "counter": (
                "Clarify: vendor retains all pre-existing IP and IP developed in "
                "delivery; customer owns its data and outputs derived solely from it."
            ),
            "approver": "General Counsel",
        },
        {
            "id": "EXCLUSIVITY_UNCOMPENSATED",
            "severity": "CRITICAL",
            "title": "Exclusivity clause without compensation",
            "predicate": lambda t: (
                t.get("exclusivity_clause_present") and not t.get("exclusivity_compensated")
            ),
            "why": (
                "Free exclusivity removes addressable market for no economic benefit. "
                "Even paid exclusivity needs a kill switch on missed quarterly minimums."
            ),
            "counter": (
                "Either strike exclusivity OR price it (minimum guaranteed spend) AND "
                "add an exit ramp if MGS isn't hit two consecutive quarters."
            ),
            "approver": "CRO + General Counsel",
        },
        {
            "id": "LONG_PAYMENT_TERMS",
            "severity": "HIGH",
            "title": "Payment terms longer than NET-45",
            "predicate": lambda t: int(t.get("payment_terms_days") or 0) > 45,
            "why": (
                "NET-60/75/90 inflates DSO, ties up working capital, and is a classic "
                "buyer ploy. Material on any deal > 10% of cash balance."
            ),
            "counter": (
                "Counter to NET-30; offer 1-2% discount for NET-15 prepay if customer "
                "won't move. Add late-payment interest of 1.5% / mo on any overdue."
            ),
            "approver": "CFO + Deal Desk",
        },
        {
            "id": "LOW_LIABILITY_CAP",
            "severity": "MEDIUM",
            "title": "Liability cap below 1x annual fees",
            "predicate": lambda t: float(t.get("liability_cap") or 0.0) < 1.0,
            "why": (
                "Customer pushing for sub-1x cap usually indicates they expect "
                "outsized claims. Don't accept without symmetric protection."
            ),
            "counter": (
                "Hold liability cap at 1x annual fees (12-month look-back), mutual; "
                "super-cap (3x) on IP and confidentiality breaches if needed."
            ),
            "approver": "General Counsel",
        },
        {
            "id": "BROAD_NON_SOLICIT",
            "severity": "MEDIUM",
            "title": "Non-solicit longer than 12 months",
            "predicate": lambda t: int(t.get("non_solicit_years") or 0) >= 2,
            "why": (
                "Multi-year non-solicit limits hiring and is increasingly unenforceable "
                "in many US jurisdictions (e.g. California). Negotiate down."
            ),
            "counter": (
                "Cap non-solicit at 12 months post-termination, scoped to employees "
                "directly engaged on the project, with exception for general advertising."
            ),
            "approver": "General Counsel + CHRO",
        },
    ]


def scan_terms(terms: dict) -> list[Redline]:
    findings: list[Redline] = []
    for rule in _rules():
        try:
            if rule["predicate"](terms):
                findings.append(
                    Redline(
                        rule_id=rule["id"],
                        severity=rule["severity"],
                        title=rule["title"],
                        why_it_matters=rule["why"],
                        standard_counter=rule["counter"],
                        approver=rule["approver"],
                    )
                )
        except (KeyError, TypeError, ValueError):
            # Missing or malformed field for this rule -> skip silently
            continue
    findings.sort(key=lambda r: (SEVERITY_RANK[r.severity], r.rule_id))
    return findings


def _render_human(deal_id: str, findings: list[Redline]) -> str:
    lines = []
    lines.append(f"Terms Redline Report: {deal_id}")
    lines.append(f"{len(findings)} landmine(s) detected.")
    lines.append("")
    if not findings:
        lines.append("No flagged terms. STILL route to General Counsel for sign-off — ")
        lines.append("this scanner only catches the 10 most common patterns.")
        return "\n".join(lines)
    for i, f in enumerate(findings, start=1):
        lines.append(f"{i}. [{f.severity}] {f.title}")
        lines.append(f"   why: {f.why_it_matters}")
        lines.append(f"   counter: {f.standard_counter}")
        lines.append(f"   approver: {f.approver}")
        lines.append("")
    lines.append("note: This is a triage tool, not legal advice. All HIGH/CRITICAL")
    lines.append("      findings must be reviewed by named approver before signing.")
    return "\n".join(lines)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Scan deal terms JSON for commercial-contract landmines.",
    )
    parser.add_argument("--input", help="Path to JSON terms")
    parser.add_argument("--output", default="human", choices=["human", "json"])
    parser.add_argument("--sample", action="store_true")
    args = parser.parse_args(argv)

    if args.sample or not args.input:
        terms = SAMPLE_TERMS
    else:
        with open(args.input) as f:
            terms = json.load(f)

    findings = scan_terms(terms)
    deal_id = str(terms.get("deal_id", "UNSPECIFIED"))
    if args.output == "json":
        print(json.dumps({
            "deal_id": deal_id,
            "finding_count": len(findings),
            "findings": [asdict(f) for f in findings],
        }, indent=2))
    else:
        print(_render_human(deal_id, findings))
    return 0


if __name__ == "__main__":
    sys.exit(main())
```
