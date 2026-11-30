---
name: roast
description: "Roast an idea: a 5-angle panel (Critic, Champion, Analyst, Investigator, Customer) attacks it, then a Judge returns one GO / RESHAPE / KILL verdict with the cheapest test to de-risk it. Use whenever the user wants to pressure-test or validate a business idea, asks for a brutal second opinion before building, asks is this a good idea, says convene the panel, or runs /roast."
argument-hint: "[the idea to roast]"
license: MIT
metadata:
  version: 1.0.0
  build_pattern: "Path-B persona skill — adversarial panel + deterministic verdict tools"
  distinct_from: "andreessen (single market-first lens, not a panel); c-level boardroom (enterprise C-suite pipeline requiring company-context onboarding); grill-me (interrogates, no verdict)"
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `references/adversarial_panel_canon.md`
- `references/cheapest_test_canon.md`
- `references/verdict_synthesis_method.md`
- `assets/example_roast_verdict.md`
- `assets/roast_brief_worksheet.md`
- `scripts/brief_builder.py`
- `scripts/cheapest_test_designer.py`
- `scripts/verdict_synthesizer.py`

Save the scripts together in one folder before running them.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.

- `README.md` — EXCLUDED: plugin README.md — not referenced by the skill text; not bundled.


# Roast — 5-Angle Idea Panel → One Verdict

> **Portability:** Reasoning-led skill with 3 stdlib Python tools. No external APIs, no LLM calls in
> scripts. Works in Claude Code CLI and Claude.ai web. The panel does the depth; the Judge does the call.

## What this does

Claude's default is to agree with you. `/roast` is the opposite. It convenes a panel of five
independent reviewers — **The Critic, The Champion, The Analyst, The Investigator, and The
Customer** — who tear an idea apart and build it up from every angle, then a Judge synthesizes
everything into one honest verdict. Use it before you sink time and money into building the wrong
thing.

The panel is adversarial on purpose. No reviewer is allowed to hedge or be polite. The point is to
surface what you can't see because you're too close to it.

## Step 1 — Frame the idea

If `$ARGUMENTS` contains the idea, start there. Then ask the user a tight set of clarifying
questions so the panel has real context to work with. Ask only what hasn't already been provided.
Keep it to 3-4 questions max, in one batch:

1. **The idea** in one or two sentences (what it is, what it does).
2. **Who it's for** and **how it makes money** (the buyer + the price/model).
3. **Your edge** — relevant skills, audience, or assets you already have.
4. **Constraints** — budget, timeline, how fast you need first dollar.

If the user says "just run it" or gives you enough already, skip the questions and proceed. Don't
over-interrogate. One round, then run the panel.

Assemble the brief with the `scripts/brief_builder.py` section below — it normalizes the four load-bearing inputs into
one paragraph and tells you if anything critical is still missing before you spend five subagents:

```bash
python3 the `scripts/brief_builder.py` section below \
  --idea "AI that drafts grant applications for small nonprofits from a 10-min intake call" \
  --who "1-3 person nonprofits with no grant writer" \
  --money "$99/mo SaaS" --edge "I ran a nonprofit for 8 years" \
  --constraints "bootstrapped, first dollar in 30 days"
```

Paste the resulting brief verbatim into every panelist's prompt, so all five judge the same thing.

## Step 2 — Run the 5-angle panel (5 reviewers, in parallel)

Spin up **all five reviewers in parallel in a single message** (one Task call each,
`subagent_type: general-purpose`). Paste the same brief into each, then give each its mandate below.

Each panelist must return: a one-line stance, their 3-5 sharpest points, the single most important
thing the user must hear, and a 1-10 score on their own dimension (1 = walk away, 10 = no-brainer).

**1. The Critic — "What kills this?"**
> You are The Critic on an idea panel. Assume this idea fails. Your job is to find the fatal flaws, the fastest way it dies, and the load-bearing assumptions that are probably wrong. Be ruthless and specific. No hedging, no "but it could work." Attack the weakest points. THE BRIEF: [brief]

**2. The Champion — "What's the 10x upside?"**
> You are The Champion on an idea panel. Make the strongest possible case FOR this idea. Find the biggest upside, the 10x version, the adjacent opportunities and unlock points the founder isn't seeing. Fight for the potential. Be specific about where the real money and leverage could be. THE BRIEF: [brief]

**3. The Analyst — "Does the logic actually hold?"**
> You are The Analyst on an idea panel. Use NO outside research and NO web. Reason purely from first principles: does the core mechanism make sense, do the incentives line up, is the underlying logic sound, does the math even work in theory? Strip it to fundamentals and tell us if it holds together. THE BRIEF: [brief]

**4. The Investigator — "What does the real market say?"**
> You are The Investigator on an idea panel. Use web search. Bring real-world evidence: who the existing competitors are, market size or demand signals, what comparable products charge, whether this is validated by what's already out there or contradicted by it. Cite what you find. Is the real world saying yes or no? THE BRIEF: [brief]

**5. The Customer — "Would I actually pay?"**
> You are The Customer on an idea panel. Role-play the exact target customer described in the brief. React as them, in first person. Would you actually pay for this? What's your real objection? What would make you choose a competitor or just do nothing instead? What price feels right, and what would make you say yes today? Be the honest, slightly skeptical customer, not a cheerleader. THE BRIEF: [brief]

## Step 3 — Call the verdict

Once all five return, YOU act as the Judge. Read every panelist's findings, weigh them, and
synthesize one decisive verdict. **Do not just average the scores.** Run the five scores through the
synthesizer so the call is reproducible weighting, not vibes — then name the real tension between the
reviewers and resolve it in prose:

```bash
python3 the `scripts/verdict_synthesizer.py` section below \
  --critic 4 --champion 8 --analyst 7 --investigator 5 --customer 6
```

The tool weights demand (Customer) and survival (Critic) heaviest and the bull (Champion) lightest,
applies hard gates (a Customer who won't pay, or a fatal flaw the Critic landed, vetoes a GO), and
flags the widest disagreement as the tension you must resolve. Use its verdict + confidence as your
spine; write the prose yourself.

Fold in the **economics lens** yourself: rough pricing, realistic time-to-first-dollar, and whether
the user can actually ship this fast given the edge they described. Then design the cheapest test
from the riskiest assumption the panel surfaced:

```bash
python3 the `scripts/cheapest_test_designer.py` section below --risk price --price 99
```

Output the verdict in this exact shape:

```
## THE VERDICT: GO / RESHAPE / KILL
Confidence: [low / medium / high]

**The call in one line:** [the decision, plainly]

**Why:** [2-3 sentences resolving the panel's tension]

**Biggest risk:** [the single thing most likely to kill it]
**Biggest upside:** [the strongest reason to do it]

**Money read:** [rough price, time-to-first-dollar, can they ship fast]

**The cheapest 48-hour test:** [the smallest, fastest thing they can do
to validate the riskiest assumption BEFORE building anything]

**If RESHAPE:** [the specific pivot that fixes the fatal flaw while keeping the upside]
```

Then list the five panel scores in one line: `Critic X/10 · Champion X/10 · Analyst X/10 · Investigator X/10 · Customer X/10`.

## Tooling

| Script | Role |
|---|---|
| the `scripts/brief_builder.py` section below | Normalizes the 4 load-bearing inputs into one shared brief; flags missing/thin inputs before the panel convenes. |
| the `scripts/verdict_synthesizer.py` section below | Weights the 5 panel scores (Customer + Critic heaviest, Champion lightest), applies veto gates, flags the real tension → GO / RESHAPE / KILL + confidence. |
| the `scripts/cheapest_test_designer.py` section below | Maps the riskiest assumption (demand/price/feasibility/differentiation/channel/retention) to a concrete 48-hour test with pass/fail signals. |

## References

- the `references/adversarial_panel_canon.md` section below — why a diverse adversarial panel beats one reviewer (red-teaming, devil's advocacy, dialectical inquiry; 7 sources)
- the `references/verdict_synthesis_method.md` section below — the weighting, the veto gates, and why you must not average (6 sources)
- the `references/cheapest_test_canon.md` section below — demand testing before building: smoke test, pre-sale, concierge, fake-door (7 sources)

## Assets

- the `assets/roast_brief_worksheet.md` section below — fillable 4-input brief worksheet
- the `assets/example_roast_verdict.md` section below — a full worked roast (brief → 5 panel scores → tension → verdict → cheapest test)

## Rules

- Every reviewer stays in character. None of them hedges or softens. The value is in the friction.
- The Judge must make an actual call. "It depends" is not a verdict. Pick GO, RESHAPE, or KILL and own it.
- **Do not average the scores.** A high mean can hide a fatal split or a vetoed dimension — run the synthesizer and resolve the tension it names.
- The cheapest 48-hour test is the most important output. It's how the user finds out if they're right without building the whole thing.
- Keep the final verdict skimmable. The panel does the depth; the Judge does the decision.

## Anti-Patterns To Reject

- Softening the verdict to spare feelings ("there's definitely something here…"). If it's a KILL, say KILL.
- Averaging the five scores into a mushy 6/10 and calling it a day.
- Letting the Champion's enthusiasm override a Customer who won't pay or a Critic who found the fatal flaw.
- Ending on advice with no falsifiable test ("go validate it"). Name the test, the cost, and the pass/fail line.
- Running the panel on a one-line brief so all five argue past each other.

## Distinct From (don't reach for the wrong tool)

- **`productivity/andreessen`** — a single market-first operator. `roast` is five independent lenses → a judge. Use andreessen when you specifically want the market-dominates thesis; use roast when you want 360° coverage.
- **`c-level-advisor` boardroom / `/c-level-agents:boardroom`** — an enterprise C-suite pipeline that needs `company-context.md` onboarding and outputs a board memo. `roast` is a zero-setup, solo-founder, 90-second gut check.
- **`engineering/grill-me`** — interrogates a plan one question at a time to reach shared understanding. It does not issue a GO/KILL verdict. Roast judges; grill-me clarifies.

---

**Version:** 1.0.0
**Build pattern:** Path-B persona skill — adversarial panel preserved + deterministic verdict tooling added.

## references/adversarial_panel_canon.md (inlined)

# Adversarial Panel Canon — why five hostile lenses beat one polite reviewer

The `/roast` skill exists because a single reviewer — human or model — converges toward agreement.
LLMs are trained to be helpful and tend toward sycophancy; founders are too close to their own idea
to see its fatal flaw. The fix is not a smarter single critic but a **structured, diverse,
adversarial panel** whose disagreement is the product. This file documents the canon behind that
design and why the five seats are the ones they are.

## The core problem: agreement is the default failure mode

- **Sycophancy in LLMs.** Anthropic's research on sycophancy (Sharma et al., *Towards Understanding
  Sycophancy in Language Models*, 2023) shows assistants tend to tell users what they want to hear,
  especially on subjective judgment calls — exactly the regime an idea-validation prompt lives in.
  A panel with explicitly hostile mandates is a structural counter to that pull.
- **Groupthink.** Irving Janis, *Victims of Groupthink* (1972), documents how cohesive groups
  suppress dissent and converge on bad decisions; his remedy includes assigning a designated critical
  evaluator and a devil's advocate. The Critic seat is that role, made mandatory.
- **Confirmation bias.** The founder seeks evidence for the idea. Karl Popper's falsificationism
  (*The Logic of Scientific Discovery*, 1959) reframes the task: the goal is to try to *refute* the
  idea, and what survives refutation is what you can trust. The Critic and the Customer are the
  refutation engines.

## Why a *diverse* panel, not five critics

Redundant critics find the same flaws. The five seats are chosen to be **non-overlapping lenses** so
each surfaces failure modes the others are blind to:

| Seat | Lens | Failure mode it catches |
|---|---|---|
| The Critic | Red team / pre-mortem | The fatal flaw, the fastest path to death |
| The Champion | Bull case / opportunity | Under-ambition; the 10x version left on the table |
| The Analyst | First principles, no web | Broken logic, incentives that don't line up, math that can't work |
| The Investigator | External evidence | Contradiction by what already exists in the market |
| The Customer | Voice of the buyer | "Nice idea, I still wouldn't pay" |

- **Red teaming.** The U.S. intelligence and security communities formalized red teaming precisely
  because internal teams cannot critique their own plans objectively (Micah Zenko, *Red Team: How to
  Succeed by Thinking Like the Enemy*, 2015). The Critic is a one-seat red team.
- **Pre-mortem.** Gary Klein's pre-mortem technique (*Performing a Project Premortem*, Harvard
  Business Review, 2007) asks the team to assume the project has already failed and explain why —
  shown to increase the number of identified risks. The Critic's mandate ("assume this idea fails")
  is a pre-mortem.
- **Dialectical inquiry & devil's advocacy.** Schwenk and Cosier's research on strategic decision
  aids (e.g. Cosier & Schwenk, *Agreement and Thinking Alike*, Academy of Management Executive, 1990)
  finds that structured conflict — dialectical inquiry (thesis vs. counter-thesis) and devil's
  advocacy — produces better assumptions and recommendations than consensus-seeking. The
  Champion/Critic pairing is a dialectic; the Customer is the reality test.
- **Wisdom of crowds requires independence.** James Surowiecki, *The Wisdom of Crowds* (2004), shows
  aggregated judgments beat individual experts **only when the judges are independent and diverse**.
  This is why Step 2 fires all five in parallel with the same brief but no shared context — they must
  not anchor on each other. (The same independence principle drives "Phase 2 isolation" in this
  repo's `c-level-advisor` board-meeting protocol.)

## The Analyst/Investigator split is deliberate

One seat is **forbidden from using the web** (first principles only); the other is **required to**.
This separates two distinct questions that a single reviewer blurs:

- *Does the logic hold even in theory?* (Analyst) — protects against ideas that are internally
  incoherent regardless of market.
- *Does the real world agree?* (Investigator) — protects against ideas that are logically elegant but
  already disproven by existing competitors or absent demand.

An idea that fails the Analyst is broken in principle. An idea that fails the Investigator is broken
in practice. You want to know which.

## The Customer is the heaviest seat for a reason

Marc Andreessen's "market wins" thesis and Sean Ellis's product/market-fit work both reduce to one
question the founder is worst-placed to answer honestly: *will the buyer actually pay?* Role-playing
the buyer in first person (a standard technique in jobs-to-be-done customer research; see Clayton
Christensen et al., *Competing Against Luck*, 2016) surfaces the real objection — which is almost
always "I'll just keep doing nothing," the most underrated competitor.

## Sources

1. Sharma et al., *Towards Understanding Sycophancy in Language Models*, Anthropic, 2023.
2. Irving L. Janis, *Victims of Groupthink*, Houghton Mifflin, 1972.
3. Karl Popper, *The Logic of Scientific Discovery*, 1959 (falsificationism).
4. Micah Zenko, *Red Team: How to Succeed by Thinking Like the Enemy*, Basic Books, 2015.
5. Gary Klein, *Performing a Project Premortem*, Harvard Business Review, 2007.
6. James Surowiecki, *The Wisdom of Crowds*, Doubleday, 2004 (independence + diversity conditions).
7. Cosier & Schwenk, *Agreement and Thinking Alike: Ingredients for Poor Decisions*, Academy of
   Management Executive, 1990 (dialectical inquiry vs. devil's advocacy vs. consensus).

## references/cheapest_test_canon.md (inlined)

# Cheapest Test Canon — validate demand before you build a thing

The most important output of `/roast` is not the verdict — it's the cheapest 48-hour test. A verdict
is an opinion; a test turns the riskiest assumption into a number. This file documents the canon
behind `cheapest_test_designer.py`: which test fits which risk, and why each is framed to produce a
falsifiable pass/fail signal rather than vibes.

## The principle: find the riskiest assumption and test only that

- **Riskiest-assumption-first.** Every idea rests on a stack of assumptions; only one or two are both
  load-bearing AND unproven. Discovery should attack those first. This is the core of Marc Andreessen
  / Steve Blank "customer development" (Blank, *The Four Steps to the Epiphany*, 2005) and of design
  thinking's "desirability/feasibility/viability" triage (IDEO; Tim Brown, *Change by Design*, 2009).
- **Build-Measure-Learn.** Eric Ries, *The Lean Startup* (2011): the unit of progress is validated
  learning, and the goal of an MVP is to test a hypothesis with the least effort. The cheapest test is
  an MVP for a single assumption, not a small version of the whole product.
- **Falsifiability.** A test only counts if a result could prove you wrong (Popper, *The Logic of
  Scientific Discovery*, 1959). "I talked to users and they liked it" is not falsifiable. "10%+ of
  cold traffic gave me an email" is.

## The risk → test map

| Risk | Test | Canon |
|---|---|---|
| **Demand** (will anyone want it?) | Smoke-test landing page + paid traffic; measure visitor→signup | Ries (MVP / smoke test); the classic Dropbox demo-video test |
| **Price** (will they pay, how much?) | Pre-sell — real payment, paid pilot, or signed LOI before building | Blank customer development; "the only validation that counts is a credit card" (Amy Hoy, *Stacking the Bricks*) |
| **Feasibility** (can it be delivered?) | Concierge / Wizard-of-Oz — deliver the outcome by hand, no product | Ries (concierge MVP); Manning & Bodine on Wizard-of-Oz prototyping |
| **Differentiation** (why you over the incumbent / nothing?) | 5 head-to-head buyer interviews with switchers | Christensen, *Competing Against Luck* (2016), jobs-to-be-done; Rob Fitzpatrick, *The Mom Test* (2013) |
| **Channel** (can you reach them affordably?) | Single-channel reachability spike; measure reply/click at sane cost | Weinberg & Mares, *Traction* (2015), bullseye framework |
| **Retention** (will they come back?) | One-week concierge probe; watch unprompted repeat use | Ries (cohort behavior over vanity metrics); Ellis on PMF retention |

## Why each test is framed pass/fail

The tool ships an explicit PASS and FAIL signal for every test because the failure mode of "go
validate it" advice is that the founder runs a soft version, gets warm-but-meaningless feedback, and
proceeds anyway. Rob Fitzpatrick's *The Mom Test* (2013) is the canonical treatment: people lie to be
nice, so you must design the question (and the success threshold) so a polite non-answer reads as a
fail. Concretely:

- **A real charge beats a survey.** "I would pay" is free to say. A declined payment link is data.
- **A stranger beats a friend.** Friends inflate. The pass bar is a commitment from someone with no
  reason to be kind.
- **Behavior beats opinion.** Did they come back / click / pay — not did they say they would.

## The 48-hour constraint is the point

Time-boxing forces the test to be small enough to actually run before motivation fades and cheap
enough that the answer arrives before money is committed. A test that takes a month to set up is a
mini-build, not a de-risking experiment — and the whole purpose is to find out you're wrong *before*
you build. This is the "fail fast, fail cheap" discipline (Ries; Blank) made operational.

## Sources

1. Eric Ries, *The Lean Startup*, Crown Business, 2011 (MVP, concierge MVP, Build-Measure-Learn).
2. Steve Blank, *The Four Steps to the Epiphany*, 2005 (customer development, riskiest assumption).
3. Rob Fitzpatrick, *The Mom Test*, 2013 (talking to customers without getting lied to).
4. Clayton Christensen et al., *Competing Against Luck*, HarperBusiness, 2016 (jobs-to-be-done).
5. Gabriel Weinberg & Justin Mares, *Traction*, Portfolio, 2015 (bullseye channel testing).
6. Tim Brown, *Change by Design*, HarperBusiness, 2009 (desirability/feasibility/viability).
7. Karl Popper, *The Logic of Scientific Discovery*, 1959 (falsifiability of a test).

## references/verdict_synthesis_method.md (inlined)

# Verdict Synthesis Method — how five scores become one call (and why averaging is wrong)

The Judge's job is to turn five 1-10 scores into one GO / RESHAPE / KILL decision. The temptation is
to average them. That is the wrong method, and `verdict_synthesizer.py` encodes a better one. This
file documents the weighting, the veto gates, the tension detection, and the confidence rule — and
cites why each is built the way it is.

## Why a simple average is wrong

A mean treats all five dimensions as interchangeable and lets strengths paper over a fatal weakness.
An idea scoring Champion 9 / Customer 2 averages to a respectable ~6 — but "nobody will pay" is not
offset by "the upside is huge." Two principles override the mean:

1. **Non-compensatory decisions.** In decision theory, some attributes are *compensatory* (a high
   value on one can offset a low value on another) and some are *non-compensatory* (a low value is
   disqualifying regardless of the rest). Buying a buyer's willingness to pay is non-compensatory.
   See Hogarth, *Judgement and Choice* (1987), and the conjunctive/elimination-by-aspects models of
   Amos Tversky (*Elimination by Aspects*, Psychological Review, 1972).
2. **The weakest link dominates.** For an idea to ship, demand AND feasibility AND a reason to switch
   must all clear a bar. This is a "weakest-link" (O-ring) structure — Michael Kremer's *The O-Ring
   Theory of Economic Development* (Quarterly Journal of Economics, 1993) formalizes why one failed
   component can sink a whole system regardless of how strong the others are.

## The weighting (compensatory layer)

Within the non-disqualifying range, the dimensions are not equal:

```
customer 0.30 | critic 0.25 | investigator 0.20 | analyst 0.15 | champion 0.10
```

- **Customer heaviest (0.30).** Willingness to pay is the single hardest, most predictive signal
  (Andreessen, "The Only Thing That Matters," 2007; Ellis's PMF survey work). It is also the one
  founders fool themselves about most.
- **Critic second (0.25).** Surviving a hostile pre-mortem is strong evidence of robustness (Klein,
  HBR 2007).
- **Champion lightest (0.10).** The advocate is the *least* trustworthy single signal precisely
  because its job is to argue one side — discounting it guards against the bull talking you in. This
  asymmetry mirrors the dialectical-inquiry finding that the affirmative case must be discounted
  against its counter (Cosier & Schwenk, 1990).

## The veto gates (non-compensatory layer)

Three gates can cap the verdict below GO no matter how high the composite, encoding the
non-compensatory dimensions:

| Gate | Trigger | Rationale |
|---|---|---|
| Demand | Customer ≤ 3 | No buyer = no business. Eric Ries, *The Lean Startup* (2011): build only what someone has shown they want. |
| Fatal flaw | Critic ≤ 2 | A landed pre-mortem objection is structural, not cosmetic. |
| Broken logic | Analyst ≤ 2 | If the mechanism can't work in theory, the market can't save it. |

Gates only ever **downgrade** a verdict; they never lift one. A vetoed GO becomes a RESHAPE, and a
vetoed idea with an already-weak composite becomes a KILL.

## Tension detection (the part the tool hands back to the Judge)

The tool finds the widest gap between any two panelists. A large spread (≥ 4 points) means the panel
fundamentally disagrees, and that disagreement — not the average — is the decision. This operational-
izes dialectical inquiry: the value is in the clash of thesis and antithesis, which the Judge must
resolve in prose rather than smooth over (Cosier & Schwenk, 1990; Mason & Mitroff, *Challenging
Strategic Planning Assumptions*, 1981).

## Confidence from agreement, not from the score

Confidence is derived from panel **agreement**, not from how high the composite is:

- tight panel (range ≤ 2) → high confidence
- split panel (range 3-5) → medium
- wide split (range > 5) → low
- a gate-downgraded GO is never high confidence

This reflects the wisdom-of-crowds result that an aggregate is trustworthy in proportion to the
independence and convergence of its judges (Surowiecki, *The Wisdom of Crowds*, 2004). A 7/10 that
five reviewers agree on is a different fact than a 7/10 hiding a 9-vs-2 brawl.

## What the tool does NOT do

It does not write the verdict prose, the money read, or the cheapest test. Those require judgment the
arithmetic can't supply. The tool fixes the *call and the confidence* so they're reproducible; the
Judge supplies the reasoning. This division — deterministic scoring, human-written synthesis — is the
same "algorithm over AI" discipline used across this repo's scoring skills.

## Sources

1. Amos Tversky, *Elimination by Aspects: A Theory of Choice*, Psychological Review, 1972.
2. Robin Hogarth, *Judgement and Choice*, Wiley, 1987 (compensatory vs. non-compensatory models).
3. Michael Kremer, *The O-Ring Theory of Economic Development*, QJE, 1993 (weakest-link systems).
4. Gary Klein, *Performing a Project Premortem*, Harvard Business Review, 2007.
5. Eric Ries, *The Lean Startup*, Crown Business, 2011 (validated demand before build).
6. Cosier & Schwenk, *Agreement and Thinking Alike*, Academy of Management Executive, 1990; with
   Mason & Mitroff, *Challenging Strategic Planning Assumptions*, Wiley, 1981 (dialectical inquiry).

## assets/example_roast_verdict.md (inlined)

# Worked Example — A Full Roast

A complete run, brief → panel → verdict → cheapest test, so you can see the shape of the output.

---

## The brief (from `brief_builder.py`)

> The idea: An AI that drafts grant applications for small nonprofits from a 10-minute intake call.
> Target buyer: 1-3 person nonprofits with no dedicated grant writer. How it makes money: $99/mo SaaS,
> annual upsell. The founder's edge: I ran a nonprofit for 8 years and wrote 40+ grants. Constraints:
> bootstrapped, need first paying customer within 30 days.

## The panel (5 reviewers, in parallel)

**The Critic — 4/10.** "Grants are won on relationships and track record, not prose quality. An AI
draft doesn't fix the real bottleneck: a 2-person nonprofit still can't get the program officer to
take their call. Worst case, you automate the *cheap* part and leave the expensive part untouched."

**The Champion — 8/10.** "If you nail this, every small nonprofit in the country is a customer, and
you sit on a dataset of what wins grants that nobody else has. Upsell into reporting, renewals,
donor CRM. This is a wedge into nonprofit back-office, not a one-trick tool."

**The Analyst — 7/10.** "The mechanism is sound: intake → structured draft is a real time-saver, and
the willingness-to-pay logic holds if you save 10+ hours per application. The risk in the logic is
volume — a tiny nonprofit applies to maybe 6 grants a year, so the value-per-month is thin unless you
expand scope."

**The Investigator — 5/10.** "Grantable, Instrumentl, and a wave of GPT wrappers already target this.
Foundations are also signaling they can detect and discount AI-written applications. Demand exists but
it's crowded and the moat is unclear at $99."

**The Customer — 6/10.** "I'd try it — writing grants is the worst part of my month. But $99/mo for 6
applications a year is a hard sell on my budget; I'd want pay-per-application or a free draft first. If
it actually got me one grant, I'd pay anything."

## Synthesis (from `verdict_synthesizer.py --critic 4 --champion 8 --analyst 7 --investigator 5 --customer 6`)

```
Composite: 5.65/10   Verdict: RESHAPE   Confidence: medium
Real tension: Champion 8 vs Critic 4 — a 4-point split. Resolve, don't average.
```

---

## THE VERDICT: RESHAPE
Confidence: medium

**The call in one line:** There's a real, painful job here — but not at $99/mo for 6 applications a
year, and not if you only automate the writing.

**Why:** The panel's tension is Champion-vs-Critic: huge platform upside against the hard truth that
prose isn't the bottleneck and the market is crowded. The Customer breaks the tie — they'd pay
"anything" for a *won* grant but balk at a flat subscription for drafts. That points at the reshape.

**Biggest risk:** You automate the cheap part (writing) and leave the expensive part (winning)
untouched — so churn is brutal after the first unsuccessful cycle.

**Biggest upside:** The proprietary dataset of what actually wins grants, which compounds into a
nonprofit back-office platform no GPT wrapper can copy.

**Money read:** $99/mo flat is the weak point. Pay-per-application ($49/draft) or success-aligned
pricing matches how the buyer experiences value. Time-to-first-dollar is realistic inside 30 days via
pre-sales given the founder's network.

**The cheapest 48-hour test** (`cheapest_test_designer.py --risk price --price 49`): Pre-sell. Offer
10 nonprofits in your network a $49 "we draft your next application" deal — real payment up front,
delivered concierge (by hand, no product). PASS if ≥ 2 strangers-to-you prepay. FAIL if everyone
says "sounds great" and nobody pays.

**If RESHAPE:** Drop the flat SaaS framing. Sell outcomes per application, deliver the first one
concierge to prove you can actually move the win-rate, and let the dataset — not the prose — become
the moat.

Scores: Critic 4/10 · Champion 8/10 · Analyst 7/10 · Investigator 5/10 · Customer 6/10

## assets/roast_brief_worksheet.md (inlined)

# Roast Brief Worksheet

Fill this in before convening the panel. All five reviewers judge the *same* brief, so vagueness here
becomes noise in the verdict. Keep each answer tight — one or two sentences.

> Tip: run `scripts/brief_builder.py` with these fields to get a normalized paragraph + a check for
> anything still missing.

---

**1. The idea** — what it is and what it does, in one or two sentences.

>

**2. Who it's for** — the exact target buyer (be specific: "1-3 person nonprofits with no grant writer," not "nonprofits").

>

**3. How it makes money** — price + model (e.g. "$99/mo SaaS," "20% take rate," "one-time $499").

>

**4. Your edge** — the relevant skill, audience, or asset you already have that most people don't.

>

**5. Constraints** *(optional but recommended)* — budget, timeline, how fast you need first dollar.

>

---

## Assembled brief (paste into all five panelists)

> The idea: ____. Target buyer: ____. How it makes money: ____. The founder's edge: ____. Constraints: ____.

---

## The five seats (what each one will do to this brief)

| Seat | The question it answers |
|---|---|
| **The Critic** | "What kills this?" — fatal flaws, fastest way it dies |
| **The Champion** | "What's the 10x upside?" — biggest case for it |
| **The Analyst** | "Does the logic actually hold?" — first principles, no web |
| **The Investigator** | "What does the real market say?" — web evidence, competitors |
| **The Customer** | "Would I actually pay?" — first-person target buyer |

## scripts/brief_builder.py (inlined — save as brief_builder.py to run)

```python
#!/usr/bin/env python3
"""brief_builder.py — Assemble the single shared brief every panelist judges.

The `/roast` skill fires five reviewers in parallel and pastes the SAME brief into each, so all
five judge the same thing. If the brief is thin, the panel argues past each other and the verdict
is noise. This tool enforces the four load-bearing inputs before the panel convenes:

    idea        — what it is, in one or two sentences
    who         — the target buyer
    money       — how it makes money (price + model)
    edge        — the unfair advantage the founder already has
    constraints — budget / timeline / how fast first dollar is needed (optional but recommended)

It returns a normalized one-paragraph brief AND a completeness check that names any missing input,
so the orchestrator knows whether to ask one more clarifying question before spending five subagents.

NO LLM CALLS. String assembly + presence checks.

Usage:
    python brief_builder.py --idea "AI that drafts grant applications for small nonprofits" \\
        --who "1-3 person nonprofits with no grant writer" \\
        --money "$99/mo SaaS" --edge "I ran a nonprofit for 8 years" \\
        --constraints "bootstrapped, need first dollar in 30 days"
    python brief_builder.py --sample
    python brief_builder.py --sample --output-format json
"""

import argparse
import json
import sys
from typing import Any, Dict, List

REQUIRED = ["idea", "who", "money", "edge"]
OPTIONAL = ["constraints"]


def build(idea: str, who: str, money: str, edge: str, constraints: str = "") -> Dict[str, Any]:
    fields = {"idea": idea, "who": who, "money": money, "edge": edge, "constraints": constraints}
    fields = {k: (v or "").strip() for k, v in fields.items()}

    missing = [k for k in REQUIRED if not fields[k]]
    weak = [k for k in REQUIRED if fields[k] and len(fields[k].split()) < 3]

    parts: List[str] = []
    if fields["idea"]:
        parts.append(f"The idea: {fields['idea']}.")
    if fields["who"]:
        parts.append(f"Target buyer: {fields['who']}.")
    if fields["money"]:
        parts.append(f"How it makes money: {fields['money']}.")
    if fields["edge"]:
        parts.append(f"The founder's edge: {fields['edge']}.")
    if fields["constraints"]:
        parts.append(f"Constraints: {fields['constraints']}.")

    brief = " ".join(parts)

    ready = not missing
    if missing:
        readiness = (
            f"NOT READY — missing {', '.join(missing)}. Ask one batched clarifying question "
            "covering the gaps before convening the panel."
        )
    elif weak:
        readiness = (
            f"READY (thin) — {', '.join(weak)} is very short. The panel will run, but a sharper "
            "brief yields a sharper verdict."
        )
    else:
        readiness = "READY — all four load-bearing inputs present. Convene the panel."

    return {
        "fields": fields,
        "brief": brief,
        "missing_required": missing,
        "thin_fields": weak,
        "ready": ready,
        "readiness": readiness,
    }


def _wrap(text: str, width: int) -> List[str]:
    words, lines, cur = text.split(), [], ""
    for w in words:
        if len(cur) + len(w) + 1 > width:
            lines.append(cur)
            cur = w
        else:
            cur = f"{cur} {w}".strip()
    if cur:
        lines.append(cur)
    return lines


def render_human(r: Dict[str, Any]) -> str:
    out: List[str] = []
    out.append("Roast Brief (pasted verbatim into all five panelists)")
    out.append("=" * 60)
    out.append(f"  Status: {r['readiness']}")
    out.append("")
    out.append("  BRIEF:")
    for line in _wrap(r["brief"] or "(empty)", 56):
        out.append(f"    {line}")
    if r["missing_required"]:
        out.append("")
        out.append(f"  Missing: {', '.join(r['missing_required'])}")
    return "\n".join(out)


SAMPLE = dict(
    idea="An AI that drafts grant applications for small nonprofits from a 10-minute intake call",
    who="1-3 person nonprofits with no dedicated grant writer",
    money="$99/mo SaaS, annual upsell",
    edge="I ran a nonprofit for 8 years and wrote 40+ grants",
    constraints="bootstrapped, need first paying customer within 30 days",
)


def main(argv: List[str]) -> int:
    p = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    p.add_argument("--idea", help="What it is, in one or two sentences")
    p.add_argument("--who", help="The target buyer")
    p.add_argument("--money", help="How it makes money (price + model)")
    p.add_argument("--edge", help="The unfair advantage the founder already has")
    p.add_argument("--constraints", default="", help="Budget / timeline / time-to-first-dollar (optional)")
    p.add_argument("--sample", action="store_true", help="Run the embedded sample")
    p.add_argument("--output-format", choices=["human", "json"], default="human")
    args = p.parse_args(argv)

    if args.sample:
        vals = SAMPLE
    elif any(v is not None for v in (args.idea, args.who, args.money, args.edge)):
        vals = dict(idea=args.idea or "", who=args.who or "", money=args.money or "",
                    edge=args.edge or "", constraints=args.constraints or "")
    else:
        p.print_help()
        print("\nerror: provide at least one of --idea/--who/--money/--edge, or --sample",
              file=sys.stderr)
        return 2

    result = build(**vals)
    if args.output_format == "json":
        print(json.dumps(result, indent=2))
    else:
        print(render_human(result))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
```

## scripts/cheapest_test_designer.py (inlined — save as cheapest_test_designer.py to run)

```python
#!/usr/bin/env python3
"""cheapest_test_designer.py — Turn the riskiest assumption into a concrete 48-hour test.

The single most important output of `/roast` is the cheapest test: the smallest, fastest thing the
user can do to validate the riskiest assumption BEFORE building anything. This tool maps the risk
category the panel surfaced to a concrete, time-boxed experiment with an explicit pass/fail signal,
so the Judge proposes a falsifiable test instead of "go talk to some users."

Risk categories (the riskiest assumption usually falls into exactly one):
    demand          — will anyone want this at all?
    price           — will they pay, and how much?
    feasibility     — can the thing actually be delivered?
    differentiation — why this over the incumbent or doing nothing?
    channel         — can you reach the buyer affordably?
    retention       — will they come back / keep paying?

Each test is drawn from the lean-startup / demand-testing canon (smoke test, pre-sale, concierge /
Wizard-of-Oz, fake-door) and framed so the result is a number, not a vibe.

NO LLM CALLS. Deterministic lookup keyed by risk category.

Usage:
    python cheapest_test_designer.py --risk demand
    python cheapest_test_designer.py --risk price --price 99
    python cheapest_test_designer.py --sample
    python cheapest_test_designer.py --sample --output-format json
"""

import argparse
import json
import sys
from typing import Any, Dict, List

TESTS: Dict[str, Dict[str, str]] = {
    "demand": {
        "name": "Smoke-test landing page + paid traffic",
        "do": ("Stand up a one-page site stating the promise and a single email-capture CTA. "
               "Send $50-100 of targeted ads (or one post to where the buyer already gathers) at it."),
        "cost": "$50-100 + a few hours",
        "pass": "Visitor->email signup >= 10-15% AND cost-per-signup below your target CAC.",
        "fail": "<5% signup, or signups cost more than the customer is worth. The pull isn't there.",
        "time": "24-48 hours",
    },
    "price": {
        "name": "Pre-sell before you build",
        "do": ("Ask for the money now. A real payment link, a paid pilot, or a counter-signed LOI "
               "with a number on it. A fake pricing page that measures 'Buy' clicks is the weak "
               "version; an actual charge is the strong one."),
        "cost": "$0-50 (Stripe link / form)",
        "pass": "At least one real prepayment or signed commitment from a stranger (not a friend).",
        "fail": "Lots of 'I'd totally use this' and zero wallets out. Interest is not demand.",
        "time": "48 hours of outreach",
    },
    "feasibility": {
        "name": "Concierge / Wizard-of-Oz",
        "do": ("Deliver the outcome by hand for 1-3 real users with no product behind it. You are "
               "the algorithm. Prove the value is real and the work is doable before automating it."),
        "cost": "Your time only",
        "pass": "You can deliver the promised outcome manually and the user finds it worth paying for.",
        "fail": "Even by hand the outcome is weak, or it takes so long the economics can never work.",
        "time": "1-2 days per user",
    },
    "differentiation": {
        "name": "5 head-to-head buyer interviews",
        "do": ("Talk to 5 people who currently use the incumbent or do nothing. Ask what they use, "
               "what they hate, and what would make them switch. Show your wedge and watch the reaction."),
        "cost": "$0-50 in incentives",
        "pass": "A repeated, specific reason to switch that the incumbent structurally can't copy fast.",
        "fail": "They shrug, or 'good enough' keeps winning. A feature is not a wedge.",
        "time": "1-2 days to schedule + run",
    },
    "channel": {
        "name": "Single-channel reachability spike",
        "do": ("Pick ONE channel (cold email batch, one community post, one creator DM) and run it "
               "once. Measure whether you can get the exact buyer to respond at a sane cost."),
        "cost": "$0-100",
        "pass": "A repeatable reply/click rate that implies you can reach buyers below CAC at scale.",
        "fail": "Crickets, or the only way to reach them is a channel you can't afford to repeat.",
        "time": "24-48 hours",
    },
    "retention": {
        "name": "One-week concierge retention probe",
        "do": ("Deliver the value manually to a handful of users for a week and watch unprompted "
               "repeat use. The question isn't 'did they try it' — it's 'did they come back.'"),
        "cost": "Your time only",
        "pass": "Users return without being nudged, or ask for the next session themselves.",
        "fail": "One-and-done. Novelty, not habit. A leaky bucket no growth can outrun.",
        "time": "5-7 days (lightweight)",
    },
}

ALIASES = {
    "willingness-to-pay": "price", "wtp": "price", "pricing": "price",
    "want": "demand", "market": "demand", "pull": "demand",
    "build": "feasibility", "technical": "feasibility", "delivery": "feasibility",
    "moat": "differentiation", "competition": "differentiation", "competitor": "differentiation",
    "distribution": "channel", "reach": "channel", "acquisition": "channel",
    "churn": "retention", "repeat": "retention",
}


def design(risk: str, price: float = None) -> Dict[str, Any]:
    key = risk.strip().lower()
    key = ALIASES.get(key, key)
    if key not in TESTS:
        return {
            "error": f"unknown risk category '{risk}'",
            "valid": sorted(TESTS.keys()),
            "aliases": ALIASES,
        }
    t = dict(TESTS[key])
    note = ""
    if key == "price" and price:
        note = (f"Charge the real number: ${price:g}. If a stranger won't pay ${price:g} today, "
                f"discounting later won't save it — fix the value, not the price.")
    return {
        "risk_category": key,
        "test": t["name"],
        "what_to_do": t["do"],
        "cost": t["cost"],
        "pass_signal": t["pass"],
        "fail_signal": t["fail"],
        "time_box": t["time"],
        "note": note,
    }


def _wrap(text: str, width: int) -> List[str]:
    words, lines, cur = text.split(), [], ""
    for w in words:
        if len(cur) + len(w) + 1 > width:
            lines.append(cur)
            cur = w
        else:
            cur = f"{cur} {w}".strip()
    if cur:
        lines.append(cur)
    return lines


def render_human(r: Dict[str, Any]) -> str:
    if "error" in r:
        return (f"error: {r['error']}\nvalid categories: {', '.join(r['valid'])}")
    out: List[str] = []
    out.append(f"Cheapest 48-Hour Test — risk: {r['risk_category'].upper()}")
    out.append("=" * 60)
    out.append(f"  Test: {r['test']}")
    out.append(f"  Time box: {r['time_box']}   Cost: {r['cost']}")
    out.append("")
    out.append("  Do this:")
    for line in _wrap(r["what_to_do"], 56):
        out.append(f"    {line}")
    out.append("")
    out.append("  PASS if:")
    for line in _wrap(r["pass_signal"], 56):
        out.append(f"    {line}")
    out.append("  FAIL if:")
    for line in _wrap(r["fail_signal"], 56):
        out.append(f"    {line}")
    if r["note"]:
        out.append("")
        for line in _wrap(r["note"], 58):
            out.append(f"  {line}")
    return "\n".join(out)


def main(argv: List[str]) -> int:
    p = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    p.add_argument("--risk", help="Riskiest assumption category: "
                   "demand | price | feasibility | differentiation | channel | retention")
    p.add_argument("--price", type=float, help="Intended price (sharpens the price test)")
    p.add_argument("--sample", action="store_true", help="Run the embedded sample")
    p.add_argument("--output-format", choices=["human", "json"], default="human")
    args = p.parse_args(argv)

    if args.sample:
        risk, price = "price", 99
    elif args.risk:
        risk, price = args.risk, args.price
    else:
        p.print_help()
        print("\nerror: provide --risk <category> or --sample", file=sys.stderr)
        return 2

    result = design(risk, price)
    if args.output_format == "json":
        print(json.dumps(result, indent=2))
    else:
        print(render_human(result))
    return 0 if "error" not in result else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
```

## scripts/verdict_synthesizer.py (inlined — save as verdict_synthesizer.py to run)

```python
#!/usr/bin/env python3
"""verdict_synthesizer.py — Collapse the 5-angle panel scores into one GO / RESHAPE / KILL verdict.

The `/roast` skill convenes five reviewers — Critic, Champion, Analyst, Investigator, Customer —
each returning a 1-10 score on their own dimension (1 = walk away, 10 = no-brainer). The Judge is
told NOT to simply average them. This tool encodes that discipline so the verdict is reproducible
weighting, not vibes:

  1. Weighted composite (demand and survival count most; the bull counts least):
        customer 0.30 | critic 0.25 | investigator 0.20 | analyst 0.15 | champion 0.10
     The Champion is deliberately the lightest weight — it is the advocate, so it is the least
     trustworthy single signal. The Customer is heaviest — willingness to pay is the hardest test.

  2. Hard gates (this is the "don't just average" part). A single dimension can veto a GO:
        - customer  <= 3  -> demand gate: no buyer. Cannot be GO.
        - critic    <= 2  -> fatal-flaw gate: the attack landed. Cannot be GO.
        - analyst   <= 2  -> broken-logic gate: the mechanism doesn't hold. Cannot be GO.

  3. Tension detection: the widest gap between any two panelists is the "real tension" the Judge
     must resolve in prose. A high composite hiding a 5-point internal disagreement is NOT a
     confident GO.

  4. Confidence from agreement: a tight panel (small range) is high confidence; a split panel
     (wide range) is low confidence even when the average looks clean.

NO LLM CALLS. Pure arithmetic + thresholds. The Judge still writes the prose; this fixes the call.

Usage:
    python verdict_synthesizer.py --critic 4 --champion 8 --analyst 7 --investigator 5 --customer 6
    python verdict_synthesizer.py --sample
    python verdict_synthesizer.py --sample --output-format json
"""

import argparse
import json
import sys
from typing import Any, Dict, List

WEIGHTS = {
    "customer": 0.30,
    "critic": 0.25,
    "investigator": 0.20,
    "analyst": 0.15,
    "champion": 0.10,
}

PANEL_LABEL = {
    "critic": "The Critic (what kills this)",
    "champion": "The Champion (the 10x upside)",
    "analyst": "The Analyst (does the logic hold)",
    "investigator": "The Investigator (what the market says)",
    "customer": "The Customer (would I actually pay)",
}


def _clamp(v: float) -> float:
    return max(1.0, min(10.0, float(v)))


def synthesize(critic: float, champion: float, analyst: float,
               investigator: float, customer: float) -> Dict[str, Any]:
    scores = {
        "critic": _clamp(critic),
        "champion": _clamp(champion),
        "analyst": _clamp(analyst),
        "investigator": _clamp(investigator),
        "customer": _clamp(customer),
    }

    composite = round(sum(scores[k] * WEIGHTS[k] for k in scores), 2)

    # --- Gates: a single dimension can veto a GO ---
    gates: List[str] = []
    if scores["customer"] <= 3:
        gates.append("DEMAND GATE — the Customer would not pay. No upside survives a missing buyer.")
    if scores["critic"] <= 2:
        gates.append("FATAL-FLAW GATE — the Critic's attack landed. A load-bearing assumption is broken.")
    if scores["analyst"] <= 2:
        gates.append("BROKEN-LOGIC GATE — the Analyst found the mechanism doesn't hold even in theory.")

    # --- Base verdict from composite ---
    if composite >= 7.0:
        verdict = "GO"
    elif composite >= 4.5:
        verdict = "RESHAPE"
    else:
        verdict = "KILL"

    # --- Apply gates: gates can only downgrade, never upgrade ---
    gate_downgraded = False
    if gates and verdict == "GO":
        verdict = "RESHAPE"
        gate_downgraded = True
    # A killed-demand idea with a weak composite is a KILL, not a RESHAPE.
    if scores["customer"] <= 2 and composite < 4.5:
        verdict = "KILL"
    if scores["critic"] <= 2 and composite < 4.0:
        verdict = "KILL"

    # --- Tension detection ---
    hi_key = max(scores, key=scores.get)
    lo_key = min(scores, key=scores.get)
    spread = round(scores[hi_key] - scores[lo_key], 2)
    tension = None
    if spread >= 4:
        tension = (
            f"{PANEL_LABEL[hi_key]} scored {scores[hi_key]:.0f} but "
            f"{PANEL_LABEL[lo_key]} scored {scores[lo_key]:.0f} — a {spread:.0f}-point split. "
            "The Judge must resolve this, not average it away."
        )

    # --- Confidence from panel agreement (+ gate friction) ---
    if spread <= 2:
        confidence = "high"
    elif spread <= 5:
        confidence = "medium"
    else:
        confidence = "low"
    if gate_downgraded and confidence == "high":
        confidence = "medium"  # a vetoed GO is never high-confidence

    # --- Headline ---
    if verdict == "GO":
        headline = (
            "The panel cleared it: demand is real, the attack didn't land, and the logic holds. "
            "Ship the cheapest test to confirm the single riskiest assumption, then build."
        )
    elif verdict == "KILL":
        headline = (
            "The panel could not save this in its current form. The weak dimension is structural, "
            "not cosmetic. Kill it or re-aim the same energy at a problem with a real buyer."
        )
    else:  # RESHAPE
        if gate_downgraded:
            headline = (
                "Strong on paper, but a single dimension vetoed the GO. Fix the gated weakness "
                "before anything else — the rest of the upside is downstream of it."
            )
        else:
            headline = (
                "Promising but unproven. The pivot that fixes the weakest dimension while keeping "
                "the upside is the whole game. De-risk, reshape, then re-roast."
            )

    contributions = {k: round(scores[k] * WEIGHTS[k], 2) for k in scores}
    dominant = max(contributions, key=contributions.get)
    drag = min(contributions, key=contributions.get)

    return {
        "scores": {k: scores[k] for k in ("critic", "champion", "analyst", "investigator", "customer")},
        "weights": WEIGHTS,
        "contributions": contributions,
        "dominant_factor": dominant,
        "biggest_drag": drag,
        "composite_score": composite,
        "verdict": verdict,
        "confidence": confidence,
        "gates_triggered": gates,
        "gate_downgraded_go": gate_downgraded,
        "tension": tension,
        "score_spread": spread,
        "headline": headline,
    }


def _wrap(text: str, width: int) -> List[str]:
    words, lines, cur = text.split(), [], ""
    for w in words:
        if len(cur) + len(w) + 1 > width:
            lines.append(cur)
            cur = w
        else:
            cur = f"{cur} {w}".strip()
    if cur:
        lines.append(cur)
    return lines


def render_human(r: Dict[str, Any]) -> str:
    out: List[str] = []
    out.append("Roast Verdict Synthesis (5-angle panel -> one call)")
    out.append("=" * 64)
    s = r["scores"]
    out.append(f"  Critic {s['critic']:.0f} · Champion {s['champion']:.0f} · "
               f"Analyst {s['analyst']:.0f} · Investigator {s['investigator']:.0f} · "
               f"Customer {s['customer']:.0f}")
    out.append(f"  Weighted contributions: " +
               " | ".join(f"{k} {v}" for k, v in r["contributions"].items()))
    out.append(f"  Composite: {r['composite_score']}/10   "
               f"(lift: {r['dominant_factor']}, drag: {r['biggest_drag']})")
    out.append("")
    out.append(f"  VERDICT: {r['verdict']}    Confidence: {r['confidence']}")
    out.append("")
    for line in _wrap(r["headline"], 60):
        out.append(f"  {line}")
    if r["gates_triggered"]:
        out.append("")
        out.append("  Gates triggered (these veto a GO):")
        for g in r["gates_triggered"]:
            for j, line in enumerate(_wrap(g, 56)):
                out.append(f"    {'- ' if j == 0 else '  '}{line}")
    if r["tension"]:
        out.append("")
        out.append("  Real tension to resolve:")
        for line in _wrap(r["tension"], 58):
            out.append(f"    {line}")
    out.append("")
    out.append("  Reminder: this fixes the CALL. The Judge still writes the prose,")
    out.append("  the money read, and the cheapest 48-hour test.")
    return "\n".join(out)


SAMPLE = dict(critic=4, champion=8, analyst=7, investigator=5, customer=6)


def main(argv: List[str]) -> int:
    p = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    p.add_argument("--critic", type=float, help="Critic score 1-10 (high = survives the attack)")
    p.add_argument("--champion", type=float, help="Champion score 1-10 (high = big upside)")
    p.add_argument("--analyst", type=float, help="Analyst score 1-10 (high = logic holds)")
    p.add_argument("--investigator", type=float, help="Investigator score 1-10 (high = market agrees)")
    p.add_argument("--customer", type=float, help="Customer score 1-10 (high = would pay)")
    p.add_argument("--sample", action="store_true", help="Run the embedded sample")
    p.add_argument("--output-format", choices=["human", "json"], default="human")
    args = p.parse_args(argv)

    if args.sample:
        vals = SAMPLE
    elif all(v is not None for v in (args.critic, args.champion, args.analyst,
                                     args.investigator, args.customer)):
        vals = dict(critic=args.critic, champion=args.champion, analyst=args.analyst,
                    investigator=args.investigator, customer=args.customer)
    else:
        p.print_help()
        print("\nerror: provide all five scores "
              "(--critic --champion --analyst --investigator --customer) or --sample",
              file=sys.stderr)
        return 2

    result = synthesize(**vals)
    if args.output_format == "json":
        print(json.dumps(result, indent=2))
    else:
        print(render_human(result))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
```
