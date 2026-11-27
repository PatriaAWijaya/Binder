---
name: story-grader
description: '>- Grade the quality of a B2B business story, narrative, or pitch on a 1–100 scale using a research-backed, weighted 10-dimension rubric. Use whenever the user asks to grade, score, rate, evaluate, critique, or assess a business story, strategic narrative, pitch, landing-page story, About page, or sales narrative, or asks "how good is this story" or "what would make this story better." Returns a headline score + verdict band, a dimension breakdown, and the ranked highest-leverage fixes.'
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined
further down as a section with the same name — read that section when the text
says to read the file. Nothing was removed; only the file references were
rewritten to point at the sections.

Inlined files:
- `references/research-basis.md`
- `references/simplicity-research.md`

# Story Grader

A scoring engine that grades a B2B business story 1–100 against ten evidence-weighted dimensions, then returns a verdict and the highest-leverage fixes. It mirrors how Hollywood "coverage" grades scripts (concept/structure/character → Pass/Consider/Recommend): multi-dimension, weighted, banded, with one headline verdict.

The research behind every weight, band, and lever is in the `references/research-basis.md` section below. Read it when you need the citation behind a fix (Raskin, Dunford, Miller, McKee, Heath, Cialdini, Binet/Field, Zak, Berger, Green & Brock). The summary below is enough to grade.

## Donald Miller's simple definition (the story spine every grade must check)

Donald Miller's one-sentence definition of a story is the baseline every artifact is held to:

> **A character who wants something encounters a problem before they can get it. At the peak of their despair, a guide steps into their life, gives them a plan, and calls them to action. That action helps them avoid failure and ends in success.**

Stripped to its simplest: **a character who wants something and overcomes conflict to get it.**

This is the spine. Before scoring the ten dimensions, locate the spine in the artifact and judge whether a first-time reader could state it back **super clearly**:

- **Character:** who is the hero? (Must be the *customer*, not the brand.)
- **Wants:** what specific thing do they want?
- **Problem:** what conflict blocks them?
- **Guide:** how does the brand show up as the guide (empathy + authority)?
- **Plan:** what's the simple path forward?
- **Call to action:** what's the one clear next step?
- **Stakes:** failure avoided / success reached.

If any of these seven beats is missing or muddy, the story is not clear, and clarity is non-negotiable: "if you confuse, you lose." Name every missing or fuzzy beat explicitly in the grade. The spine clarity check is the lens you carry through all ten dimensions, not a separate score: it maps onto Dim 1 (through-line), Dim 2 (customer-as-hero), Dim 3 (problem/stakes), Dim 5 (clarity), and Dim 9 (CTA).

## The core belief that shapes the weighting

B2B is **not** an exception to emotion. The strongest evidence (Binet & Field's IPA Databank work for the LinkedIn B2B Institute: emotional strategies drive ~7x more very-large long-term business effects than rational ones; System1: ~75% of B2B ads score ≤1 star emotionally) says most B2B storytelling is emotionally inert, and emotion is a real differentiator. So emotion is weighted heavily even for "serious" B2B copy, while a rational proof + CTA layer is still required for conversion. Also: ~95% of buyers aren't in-market at any time (the 95-5 rule), so a foundational story must build durable memory and emotion, not just rational activation.

## How to grade

1. **Get the artifact and its type.** Ask for the story text if not provided. Note the asset type (website/About page, founding story, strategic narrative, pitch deck, sales email, social post, proposal), it tunes the weights (see "Asset-type weighting").
2. **Locate the story spine first.** Before any dimension scoring, walk Miller's seven beats (character / wants / problem / guide / plan / CTA / stakes) and confirm a first-time reader could restate the spine super clearly. Note every beat that is missing, vague, or where the brand has hijacked the hero role. This check feeds Dims 1, 2, 3, 5, and 9 below.
3. **Score each of the 10 dimensions 1–10** against the anchored bands. Calibrate to the middle: most real stories land at 5–6 per dimension. Reserve 9–10 for genuinely exceptional, differentiated execution. Be a tough, specific grader, not a flatterer.
4. **Multiply each raw score by its weight, sum to a 1–100 total.** (Weights sum to 100, so weighted total = Σ(raw/10 × weight).)
5. **Apply gating caps** (below), these can cap the verdict regardless of total.
6. **Map total to a verdict band.**
7. **Rank fixes by `weight × (10 − raw)`**, biggest available score recovery first.
8. **Output in the required format** (below), leading with the single highest-leverage fix (BLUF).

## The 10 dimensions and weights

| # | Dimension | Weight | What it tests |
|---|-----------|--------|---------------|
| 1 | **Strategic through-line & positioning** | 15 | One repeatable idea; names a real change in the world + an old-mindset enemy (not a competitor); answers "why us vs. the alternatives, including doing nothing"; differentiated value is explicit. |
| 2 | **Customer-as-hero clarity** | 13 | Customer is unmistakably the hero with a specific desire; brand is the guide showing empathy + authority; "what's in it for me" lands in the first beats. |
| 3 | **Problem, stakes & conflict/tension** | 12 | External + internal + philosophical problem; a genuine gap between expectation and reality; real stakes for inaction. |
| 4 | **Emotional resonance** | 13 | A specific *high-arousal* emotion tied to the buyer's internal stakes (ambition, fear of failure, relief, status, belonging); a "me too" recognition moment; character-driven enough to build trust. |
| 5 | **Clarity & cognitive fluency** | 11 | A non-expert could restate the core idea after one read; concrete, specific, single through-line, no jargon (beats the curse of knowledge); plain-English readability (grade 6 to 9, sentences averaging under 20 words, short words). See "Readability check" below. |
| 6 | **Hook & opening** | 8 | The opening creates a specific curiosity gap / inciting tension in the first beats (first three seconds for video). |
| 7 | **Transformation & promised land** | 8 | Vivid before→after; a clear, desirable success state the reader can picture. |
| 8 | **Credibility & proof** | 8 | Authority + social proof + concrete specifics, *woven into* the narrative, not bolted on; no over-claiming. |
| 9 | **Call to action & conversion path** | 7 | One explicit, low-friction next step (direct + transitional); not buried, not absent. |
| 10 | **Memorability & transmissibility** | 5 | A portable through-line, a surprising element, social currency (sharing it makes the sharer look smart). |

Dimensions 1–5 (emotion + through-line + customer-as-hero + clarity + stakes ≈ 64 of 100) are the load-bearing core. Most score recovery lives there.

## Readability check (feeds Dimension 5)

Clarity (Dim 5) is partly measurable, so measure it, don't just eyeball it. Before scoring Dim 5, estimate the readability and note where the copy breaks the targets:

- **Flesch-Kincaid grade level.** Target 6 to 8 for marketing and persuasion (most B2B story artifacts), up to 9 for a general audience. Above grade 10 to 12, drop the Dim 5 score: the curse of knowledge has won.
- **Average sentence length 14 to 20 words, 15 ideal.** Flag any sentence over 25 words. One main idea per sentence.
- **Short words.** A three-plus-syllable word where a plain one exists is a Dim 5 deduction.
- **Active voice.** Heavy passive voice (over about 10% of sentences) reads as corporate fog and lowers Dim 5.

Why this is a score and not just a style note: easy-to-process prose is judged more true, more trustworthy, and more persuasive (processing fluency); needlessly complex vocabulary makes the writer seem less intelligent (Oppenheimer 2006). A reader who has to work to decode the sentence never reaches the story. The full evidence basis is in the `references/simplicity-research.md` section below (targets, mechanism, the 2024 RCT, and the staged rubric).

Necessary but not sufficient. A 2024 RCT of about 2,235 adults found that lowering grade level alone did not improve comprehension or trust. So a story can hit the readability targets and still fail Dim 5 if the through-line is muddy or the logic skips a step. Readability is a floor for Dim 5, not the whole score. Reward it when present, but keep grading coherence, concreteness, and the spine.

## Anchored bands (apply to every dimension)

- **1–2 (Absent/Broken):** element is missing or actively counterproductive.
- **3–4 (Weak):** present but generic, vague, or misexecuted.
- **5–6 (Competent/Average):** functional, on-brief, unremarkable, where most stories land.
- **7–8 (Strong):** clearly above average; the lever is doing real work.
- **9–10 (Exceptional):** best-in-class; memorable, differentiated, evidence-aligned.

Each dimension's 1-vs-10 contrast is spelled out in the `references/research-basis.md` section below ("The Recommended Rubric"). Pull it when a score needs a precise anchor.

## Gating caps (can override the total)

- If **Dim 4 (emotion)** OR **Dim 1 (through-line)** ≤ 4 → cap the verdict at "Competent" (these are load-bearing).
- If **Dim 9 (CTA)** ≤ 2 → flag **"will not convert"** even if the narrative is strong.
- If **Dim 5 (clarity)** ≤ 3 → flag **"clarity gate failed"**, nothing else lands if the reader is confused.
- If **the story spine is not super clear** (any of Miller's seven beats, character / wants / problem / guide / plan / CTA / stakes, is missing or muddy, or the brand is cast as the hero instead of the customer) → flag **"spine unclear"** and cap the verdict at "Competent". A reader who cannot restate the spine after one read does not have a working story, no matter how polished the prose.

## Verdict bands

- **90–100, Exceptional / "Recommend":** publish; best-in-class on the load-bearing levers.
- **75–89, Strong / "Consider":** ship with targeted polish on 1–2 dimensions.
- **60–74, Competent:** workable foundation, underperforming on emotion, through-line, or clarity; revise before heavy distribution.
- **40–59, Weak:** structural problems on multiple core dimensions; rewrite.
- **Below 40, Broken:** brand-as-hero, feature-dump, no stakes, no ask; start over.

## Asset-type weighting (optional tuning)

Default weights fit website/foundational stories. Adjust before scoring when the asset clearly differs, and say so:
- **Social posts:** raise Hook (6) and Memorability (10); lower Proof and CTA.
- **Proposals / sales decks:** raise Proof (8) and CTA (9); the JOLT "no decision" data makes acknowledging the status quo/alternatives and naming differentiated value critical here.
- **Website / About pages:** default weights.

## Grade functions, not formulas

Reward the underlying *jobs* (problem salience, tension, vision, proof, ask), not rigid adherence to PAS / AIDA / SB7. Good storytelling in any structure should score well. A story can be gamed by formulaic adherence with no real resonance; keep a qualitative authenticity check and call it out when copy is technically complete but emotionally hollow.

## Required output format

1. **BLUF: the single highest-leverage fix**, stated first in one line.
2. **Headline 1–100 score + verdict band** (plus any gating flag triggered).
3. **Story spine check (Miller):** one line per beat (character, wants, problem, guide, plan, CTA, stakes), each marked clear / vague / missing, so it's obvious at a glance whether the spine is super clear. Call out anything fuzzy or any brand-as-hero hijack.
4. **Weighted breakdown table:** each dimension's raw 1–10, weight, weighted contribution, and a one-line "why."
5. **Top 3 improvement levers**, ranked by `weight × gap-to-10`, each with a concrete, evidence-named fix (e.g., "Name the enemy as an old mindset, not a competitor" per Raskin).

## Honest limits to keep in mind

Some pillars are practitioner heuristics, not peer-reviewed science (StoryBrand, Raskin, Pixar/Vonnegut, PAS/AIDA), lean the *weighting* on the empirically grounded ones (Cialdini, transportation theory, Binet/Field, Heath, Berger). The identifiable-victim effect failed a 2023 preregistered replication, so treat "one vivid protagonist beats statistics" as a craft heuristic, not a law. The 7x emotion figure, the ~75% one-star result, and the 95-5 rule are industry research (directionally strong, widely cited, not journal-grade). Weights are a defensible starting point, tune against real engagement/conversion data over time. Full caveats in the `references/research-basis.md` section below.

## references/research-basis.md (inlined)

# A Research-Backed 1–100 Rubric for Grading the Quality of a B2B Business Story

## TL;DR
- **Build the rubric as 10 weighted dimensions summing to 100**, organized to mirror the awareness→interest→emotion→persuasion→conversion arc you named, with the heaviest weight on the three levers the evidence most consistently ties to business effect: a sharp strategic through-line/positioning, customer-as-hero clarity, and emotional resonance. Each dimension gets a 1–10 anchored band, a weight, and named improvement levers.
- **The evidence converges on a small set of "great vs. mediocre" discriminators**: a clear protagonist with desire and stakes; a real gap/conflict (McKee); the brand as guide not hero (Miller); a named change/enemy and a "promised land" (Raskin); concreteness and a single idea over jargon (Heath); high-arousal emotion (Berger) and character-driven arcs that build trust (Zak); narrative transportation (Green & Brock); and credible proof. B2B is **not** an exception to emotion — Binet & Field's IPA-databank work for the LinkedIn B2B Institute found emotional strategies drive **7x more "very large business effects" in the long term** than rational ones.
- **Operationalize each dimension with observable signals and a 1-vs-10 contrast**, weight them, sum to 100, map to verdict bands (e.g., 90–100 "Recommend"), and always output the weighted breakdown plus the single highest-leverage fix — mirroring how mature script "coverage" grades concept/structure/character/dialogue and returns Pass/Consider/Recommend.

## Key Findings

### The unifying logic
Every credible framework, from screenwriting to behavioral science, rewards the same underlying mechanics. A great business story (a) makes a specific protagonist's desire and stakes clear, (b) opens a gap between expectation and reality that creates tension and curiosity, (c) positions the customer as hero and the brand as guide, (d) frames a larger change/enemy and a vivid "promised land," (e) earns emotion through concreteness and character, (f) proves its claims credibly, (g) is built around one memorable idea, and (h) ends with a clear next action. A poor story is brand-as-hero, feature-dumped, abstract, jargon-laden, conflict-free, emotionally flat, and either has no ask or a buried one.

### The B2B-specific evidence that should shape weighting
The biggest myth the rubric must correct is that B2B buyers are purely rational. The research strongly contradicts this. Binet & Field's analysis of the IPA Databank found emotional, brand-building advertising outperforms rational messaging for long-term growth; their LinkedIn B2B Institute report *The Five Principles of Growth in B2B Marketing* (IPA Databank, 1998–2018) states that "B2B marketing strategies that appeal to an audience's emotions drive a massive 7x more very large business effects in the long term than campaigns that appeal to them on a rational level." Rational messaging wins mainly for short-term activation (their data also supports a roughly **46% brand-building / 54% activation** B2B budget split, versus 60/40 for B2C). Independently, System1's emotional "Star Rating" testing found that of 1,600 B2B ads shown to ~6 million people over four years, about **75% scored one star or less** (contributing zero long-term market-share growth) and none reached five stars — evidence that most B2B storytelling is emotionally inert and that emotion is a genuine differentiator. This justifies weighting emotional resonance heavily even in a "serious" B2B context, while still requiring a rational/proof layer for conversion.

A second corrective: most buyers aren't even in-market. Ehrenberg-Bass's John Dawes (writing for the LinkedIn B2B Institute, 2021) formalized the **"95-5 rule"** — at any given time only ~5% of business buyers are in-market and ~95% are not — which is why a foundational story must build durable memory and emotion, not just rational activation.

### How professionals already score narrative
Script "coverage" — Hollywood's mature, decades-old narrative-grading system — converges on a near-universal category set: **concept, story/structure, character, dialogue, and (often) theme, pacing, originality, and marketability**, each graded (Excellent/Good/Fair/Poor or 1–10) and rolled into an overall **Pass / Consider / Recommend**. Readers note most scripts cluster mid-scale (5–6) and top scores are rare. This is the closest existing analog to what you want and validates a multi-dimension, weighted, banded approach with a single headline verdict.

## Details: The Nine Research Areas and the Levers They Yield

### 1. Narrative craft / story structure fundamentals
The transferable spine across three-act structure, Freytag's pyramid, Campbell's hero's journey, Snyder's *Save the Cat*, Truby, Vonnegut, and Pixar is remarkably consistent:
- **Protagonist with a clear desire/goal.** McKee: the energy of the protagonist's desire is the "spine" of the story. Pixar Rule #2: keep in mind what's interesting to the *audience*. For business: the customer must be the protagonist and their want must be explicit.
- **The gap / conflict.** McKee's central mechanic: "the substance of a story is the gap that splits open between what a human being expects… and what really does happen." No gap = events, not story. This is the single most useful craft test: does the story contain real conflict/tension, or is it frictionless?
- **Stakes.** Pixar: "What are the stakes? Give us reason to root for the character. What happens if they don't succeed?" StoryBrand: "your story needs stakes."
- **Transformation/change.** Stories exist to show change; the protagonist must move from one state to another (Pixar Story Spine: "Once upon a time… Every day… One day… Because of that… Until finally…").
- **Resolution.** A clearly defined, specific ending the audience can hope for.
- **Vonnegut's discipline**: one dramatic question; give readers information fast; "be a sadist" (raise stakes). Simplicity/focus recurs everywhere (Pixar Rule #5: "Simplify. Focus.").

What separates great from mediocre in craft terms: presence of a genuine gap/turning point, a protagonist with agency and a defined want, escalating stakes, and a single clear through-line rather than a sprawl of messages.

### 2. StoryBrand & B2B/marketing story frameworks
- **Donald Miller's SB7**: Character (customer = hero) → Problem (external, internal, philosophical) → Guide (empathy + authority) → Plan → Call to Action (direct + transitional) → Failure/Stakes → Success. Core levers: customer-as-hero; address the *internal* problem (companies sell solutions to external problems, but customers buy solutions to internal problems); brand demonstrates empathy AND authority; keep the plan simple (~3 steps); make the CTA explicit and repeated; use stakes "like salt" — a pinch.
- **Andy Raskin's strategic narrative**: (1) Name a big, undeniable **change** in the world that raises stakes; (2) Name the **enemy** — crucially an *old mindset*, not a competitor; (3) Tease the **promised land** (a desirable, hard-to-reach future); (4) Introduce capabilities as **"magic gifts"** to reach it; (5) Present **evidence** you can deliver. Differentiation comes from making sense of the buyer's world (empathy) — the "humble awakener," not the "bragging doctor."
- **April Dunford (positioning → pitch)**: Strongest single corrective for B2B — the pitch must answer "**Why pick us over the alternatives?**" Components: market **insight**, **alternatives** (grouped approaches, incl. the status quo/"do nothing"), **perfect-world** criteria, **differentiated value**, **proof**, objections, the ask. The "no decision" risk she emphasizes is well-documented: Dixon & McKenna's *The JOLT Effect* (HBR, 2022; analysis of 2.5M+ recorded sales conversations) found that "anywhere between 40% and 60% of deals today end up lost to customers who express their intent to purchase, but ultimately fail to act," with indecision present in ~87% of deals — and that ~56% of "no decision" losses stem from customer *indecision* (fear of messing up) versus ~44% from preference for the status quo. This argues the rubric must reward acknowledging the status quo/alternatives and naming differentiated value, not just an emotional arc.
- **PAS / Before-After-Bridge / AIDA**: lightweight conversion scaffolds. PAS = Problem → Agitate → Solution; BAB = Before → After → Bridge; AIDA = Attention → Interest → Desire → Action. Useful as conversion-layer checks. Caveat: a 1999 review (Vakratsas & Ambler) and critics note these are heuristics, not laws — the brain doesn't process in strict sequence — so the rubric should reward the *underlying functions* (problem salience, tension, vision, ask) rather than rigid formula adherence.
- **Customer-as-hero vs brand-as-hero**: near-universal practitioner consensus is customer-as-hero (Miller); the evidence-based nuance from Dunford/Raskin is that the brand must still assert a strong point of view and differentiated value. The rubric should penalize brand-as-hero ego copy but also penalize a "guide" so passive it never says why to choose it.

### 3. Persuasion & behavioral science
- **Cialdini's 7 principles**: reciprocity, commitment/consistency, social proof, authority, liking, scarcity, unity. The most empirically grounded persuasion framework available — per ASU's W. P. Carey School (Oct 2024, *Influence* 40th-anniversary), Cialdini "has written over 240 scientific peer-reviewed articles," and *Influence* plus *Pre-Suasion* have sold "more than seven million copies in 49 languages." For a story, the highest-yield principles are **authority + social proof** (credibility), **liking/unity** (shared identity), and **commitment** (the CTA). Scarcity/urgency tie to stakes.
- **Narrative transportation (Green & Brock, 2000)**: being absorbed in a story ("transportation": imagery + affect + attentional focus) increases story-consistent beliefs and favorable evaluations of protagonists, and reduces counterarguing — a mechanism distinct from the Elaboration Likelihood Model's central/peripheral routes. Drivers: identifiable protagonist, vivid imagery, and a tension-carrying arc. This is the academic backbone for why story beats a feature list.
- **Paul Zak's neuroscience**: character-driven stories with an emotional arc and rising tension cause oxytocin release, which predicts willingness to act. In Lin, Grewal, Morin, Johnson & Zak (*PLOS ONE*, 2013), participants given oxytocin (vs. placebo) after watching 16 public-service ads "donated to 57% more causes, donated 56% more money, and reported 17% greater concern." Two requirements: **sustain attention via tension**, then **enable empathy via character**. Direct support for weighting both a tension/arc lever and a character lever.
- **Berger's high-arousal emotion**: sharing and action are driven by *high-arousal* emotions (awe, excitement, amusement, anger, anxiety), not low-arousal ones (sadness, contentment). "When we care, we share."
- **Specificity / identifiable victim effect (Small, Loewenstein & Slovic, 2007, *Organizational Behavior and Human Decision Processes* 102(2):143–153)**: participants reading only "Rokia's" individual story donated an average of **$2.38** versus **$1.14** for those reading only statistical famine information (of $5 given) — people respond more to one named, vivid individual than to statistics. Strong support for a concreteness/single-protagonist lever. Caveat below.
- **Curiosity / information-gap theory (Loewenstein, 1994)**: curiosity is the felt gap between what one knows and wants to know; it peaks with *partial* knowledge (a specific, bounded gap), not total ignorance. Basis for hooks/open loops.

### 4. Emotional connection & resonance
- B2B is not exempt from emotion (Binet & Field's 7x finding; the ~75% of B2B ads scoring ≤1 star in System1 testing). 
- Mechanisms of genuine connection: relatability / the "me too" recognition moment (Miller's internal problem; Pixar emotional honesty), vulnerability, tension-and-release, and empathy demonstrated before authority.
- Register matters: B2B emotion is often about fear of failure, status/respect, relief, ambition, and belonging rather than sentimentality — but the arousal must be real. The rubric should reward identifiable emotional registers tied to the buyer's internal stakes.

### 5. Clarity, message & cognitive fluency
- **Heath brothers, *Made to Stick* — SUCCESs**: Simple, Unexpected, Concrete, Credible, Emotional, Stories. "Simple = core + compact" (find the single core idea).
- **Curse of knowledge** (Newton's 1990 tappers/listeners study): experts can't un-know what they know, defaulting to abstraction/jargon — the #1 clarity killer in B2B. The rubric needs an explicit jargon/abstraction penalty and a "single core idea" test.
- Processing/cognitive fluency: easier-to-process messages are more persuasive and trusted; StoryBrand frames the brain as drawn to clarity, away from confusion ("if you confuse, you lose").

### 6. Attention, hooks & openings
- First lines carry disproportionate weight. Information-gap theory (Loewenstein) and the "open loop" justify a hook/opening lever: does the opening create a specific curiosity gap or tension in the first beats? McKee's analog: the inciting incident in a 90-minute film happens early; "in a 90-second video, it happens in the first three seconds."
- Heath's "Unexpected": break a pattern to grab attention, then use a curiosity gap to hold it.

### 7. Credibility & proof
- Specific, concrete detail is itself a credibility signal (Heath's "Sinatra Test," vivid details; Green & Brock: highly transported readers "found fewer false notes").
- Cialdini authority + social proof; Raskin's "evidence"/Dunford's "proof" steps: case studies, named customers, data, quotes.
- Balance: proof must be *woven into* the narrative, not bolted on; over-claiming or fearmongering undermines trust (Miller: stakes "like salt"). The rubric should reward proof that supports the emotional claim without deflating it.

### 8. Memorability & transmission
- **Berger's STEPPS** (*Contagious*): Social currency, Triggers, Emotion (high-arousal), Public, Practical value, Stories. Since the foundational story will be distributed, reward a memorable through-line, a remarkable/surprising element, social currency (does sharing it make the sharer look smart/in-the-know), and practical value.
- A single, repeatable core idea (Heath) and a "promised land" phrase (Raskin — e.g., Uberflip's seven-word promised land) make the story portable across channels.

### 9. Existing scoring systems
- **Script coverage** (Wikipedia; WeScreenplay; ScreenCraft; Final Draft; Slated; Stage 32): grades **concept, story/structure, character, dialogue, theme, pacing, originality**, often 1–10 or Excellent/Good/Fair/Poor, rolled into **Pass / Consider / Recommend**. Near-universal core: Concept, Character, Dialogue. Most scripts cluster at 5–6; top scores are rare — useful calibration for banding.
- **Content/advertising effectiveness**: System1's 1–5 "Star Rating" emotional measure; IPA effectiveness framing (brand vs activation) — both reinforce an emotion-weighted scoring logic.
- **Copywriting evaluation**: the 4 U's (Useful, Urgent, Unique, Ultra-specific) and the clarity/specificity emphasis above.

## The Recommended Rubric

### Structure
Ten dimensions, each scored 1–10 against anchored bands, multiplied by a weight, summed to 100. The weights are derived from how strongly the evidence ties each lever to business effect (emotion, clarity, and strategic through-line are most consistently load-bearing) and from your five named jobs (awareness, interest, emotion, persuasion, conversion).

| # | Dimension | Weight | Primary job(s) | Anchored in |
|---|-----------|--------|----------------|-------------|
| 1 | Strategic through-line & positioning (one idea; named change/enemy; differentiated "why us vs. alternatives") | 15 | Persuasion, Interest | Raskin; Dunford; Heath (Simple) |
| 2 | Customer-as-hero clarity & relevance (who; their desire; brand-as-guide) | 13 | Awareness, Interest | Miller SB7; Pixar |
| 3 | Problem, stakes & conflict/tension (external+internal+philosophical; the gap) | 12 | Interest, Emotion | McKee; Miller; Zak |
| 4 | Emotional resonance (high-arousal; identifiable register; "me too") | 13 | Emotion, Conversion | Binet/Field; Berger; Zak; transportation theory |
| 5 | Clarity & cognitive fluency (no jargon; concrete; single core idea) | 11 | Awareness, all | Heath SUCCESs; curse of knowledge |
| 6 | Hook & opening (curiosity gap / inciting tension up front) | 8 | Awareness | Loewenstein; McKee; Heath (Unexpected) |
| 7 | Transformation & promised land (vivid before→after; clear success state) | 8 | Interest, Conversion | Raskin; Pixar; BAB |
| 8 | Credibility & proof (woven authority + social proof + specifics) | 8 | Persuasion, Conversion | Cialdini; Dunford; Heath (Credible) |
| 9 | Call to action & conversion path (explicit, single, low-friction; direct+transitional) | 7 | Conversion | Miller; AIDA; Cialdini (commitment) |
| 10 | Memorability & transmissibility (through-line; surprise; social currency) | 5 | Awareness (distribution) | Berger STEPPS; Heath |

### Anchored bands (apply to every dimension)
Use a 1–10 scale per dimension with these general anchors, then dimension-specific signals:
- **1–2 (Absent/Broken):** the element is missing or actively counterproductive.
- **3–4 (Weak):** present but generic, vague, or misexecuted.
- **5–6 (Competent/Average):** functional, on-brief, unremarkable — where most stories land.
- **7–8 (Strong):** clearly above average; the lever is doing real work.
- **9–10 (Exceptional):** best-in-class; memorable, differentiated, evidence-aligned.

**Dimension 1 — Strategic through-line & positioning (1 vs 10):**
- *1:* No discernible single idea; a feature list; "we're a leading provider of…"; no sense of why this vs. alternatives or the status quo.
- *10:* One undeniable idea a reader can repeat verbatim; names a real change in the world and an old-mindset enemy (Raskin); answers "why us vs. the alternatives, including doing nothing" (Dunford); differentiated value is explicit.

**Dimension 2 — Customer-as-hero (1 vs 10):**
- *1:* Brand is the hero; copy is about the company's history/greatness; customer barely appears.
- *10:* Customer is unmistakably the hero with a specific desire; brand is the guide showing empathy + authority; "what's in it for me" is answered in the first beats.

**Dimension 3 — Problem, stakes & conflict (1 vs 10):**
- *1:* No problem named, or only a shallow external one; no tension; nothing at risk.
- *10:* External + internal + philosophical problem; a genuine gap between expectation and reality; clear stakes for inaction (the "fear of messing up" the JOLT data shows drives no-decision).

**Dimension 4 — Emotional resonance (1 vs 10):**
- *1:* Purely rational/feature copy; flat; no identifiable emotion; assumes B2B = unemotional.
- *10:* Evokes a specific high-arousal emotion tied to the buyer's internal stakes (ambition, fear of failure, relief, status, belonging); a "me too" recognition moment; character-driven enough to build trust.

**Dimension 5 — Clarity & cognitive fluency (1 vs 10):**
- *1:* Jargon-dense, abstract, multi-idea sprawl; reader can't restate what's being offered (curse of knowledge in full force).
- *10:* A non-expert could restate the core idea after one read; concrete and specific; one through-line; effortless to process.

### Scoring output and verdict bands
Sum weighted scores to a 1–100 total. Recommended bands (calibrated to the script-coverage reality that most work clusters mid-scale and top scores are rare):
- **90–100 — Exceptional / "Recommend":** publish; best-in-class on the load-bearing levers.
- **75–89 — Strong / "Consider":** ship with targeted polish on 1–2 dimensions.
- **60–74 — Competent:** workable foundation but underperforming on emotion, through-line, or clarity; revise before heavy distribution.
- **40–59 — Weak:** structural problems on multiple core dimensions; rewrite.
- **Below 40 — Broken:** brand-as-hero, feature-dump, no stakes, no ask; start over.

### Required output format for the scoring engine
1. **Headline 1–100 score + verdict band.**
2. **Weighted breakdown table**: each dimension's raw 1–10, weight, weighted contribution, and a one-line "why."
3. **Top 3 improvement levers**, ranked by *weight × gap-to-10* (biggest score recovery first), each with a concrete, evidence-named fix (e.g., "Name the enemy as an old mindset, not a competitor — Raskin").
4. **The single highest-leverage fix** stated first (BLUF).

## Recommendations
1. **Adopt the 10-dimension, weighted-to-100 model with anchored 1–10 bands and a Pass/Consider/Recommend-style verdict.** It is defensible (mirrors mature script-coverage practice), operationalizable (every dimension has observable signals), and improvement-oriented (weights let you rank fixes).
2. **Weight emotion + strategic through-line + customer-as-hero + clarity as the core (≈52 of 100).** This reflects the strongest evidence (Binet/Field 7x; transportation theory; Heath; Raskin/Dunford) and prevents the rubric from rewarding polished but emotionally inert, brand-centric, or jargon-heavy B2B copy.
3. **Build the engine to always rank fixes by weight × gap**, so guidance is automatically prioritized to the largest available score recovery.
4. **Calibrate graders to the middle**: most real stories should score 5–6 per dimension; reserve 9–10 for genuinely exceptional execution, matching how professional readers score.
5. **Install gating thresholds that can cap the verdict regardless of total:** (a) if Dimension 4 (emotion) OR Dimension 1 (through-line) scores ≤4, cap the overall verdict at "Competent" — these are load-bearing; (b) if Dimension 9 (CTA) scores ≤2, flag "will not convert" even if the narrative is strong; (c) if clarity/jargon (Dim 5) scores ≤3, flag "clarity gate failed," because nothing else lands if the reader is confused.
6. **Score functions, not formulas:** grade the underlying jobs (problem salience, tension, vision, proof, ask), not rigid adherence to PAS/AIDA/SB7, so the rubric rewards good storytelling in any structure.
7. **Tune weights against outcome data over time** and consider asset-specific weight profiles: social posts may weight hook/memorability higher; proposals may weight proof/CTA higher; website pages sit between.

## Caveats
- **Some popular frameworks are practitioner heuristics, not peer-reviewed science** (StoryBrand, Raskin, Pixar/Vonnegut rules, PAS/AIDA). They are widely validated by use and internally consistent with the academic findings, but the rubric should lean its *weighting* on the empirically grounded pillars (Cialdini, transportation theory, Binet/Field, Heath's underlying research, Berger's sharing studies).
- **The identifiable victim effect failed a high-powered 2023 preregistered replication.** Maier, Wong & Feldman (2023, *Collabra: Psychology* 9(1):90203) reported "We found no empirical support for the identifiable victim effect (ηp2 = .000, 95% CI [.000, .003])" and found that reanalysis of the prior meta-analysis "suggested publication bias in the literature." Use "one vivid protagonist beats statistics" as a craft heuristic, not a settled law.
- **The 7x B2B emotion figure, the ~75% one-star System1 result, and the 95-5 rule come from industry research** (IPA Databank via the LinkedIn B2B Institute; System1; Ehrenberg-Bass), not peer-reviewed journals. They are directionally strong, consistent with each other, and widely cited — but industry-sourced, and some adjacent System1 figures (e.g., 5-star ads averaging ~3% long-term growth) are reported secondhand via Marketing Week rather than an original System1 PDF.
- **Neuroscience claims (Zak's oxytocin) are real but sometimes overstated** in popular retellings; the strongest direct evidence is the 2013 *PLOS ONE* oxytocin-administration study. Treat it as a supportive mechanism, not proof of any specific copy choice.
- **The JOLT "no decision" range (40–60%)** is from analysis of recorded B2B sales conversations and is most directly about live sales motions; it generalizes well to written pitches/proposals but less precisely to top-of-funnel awareness content.
- **Weights are a defensible starting point, not a law of nature.** Tune them against engagement/conversion/sales data once in use; they may shift by asset type.
- **Any rubric can be gamed** (formulaic adherence without genuine resonance); keep a human or qualitative authenticity check, which professional readers consistently note cannot be fully reduced to a checklist.

## references/simplicity-research.md (inlined)

# The Science of Simplicity: Optimal Clarity Targets for Explaining Complex Things — and a Grading Rubric to Enforce Them

## TL;DR
- **Aim for a Flesch–Kincaid Grade Level of 7–9 (Flesch Reading Ease 60–70) as the default target for explaining complex subjects to a general or mixed-expert audience**, with a stretch goal of grade 6–8 for marketing/persuasion and a floor of grade 5–6 only for low-literacy or safety-critical content. Per The Literacy Project/OECD PIAAC data, the average American reads at a 7th–8th-grade level, and a March 2020 Gallup analysis of US Department of Education PIAAC data found that 54% of Americans aged 16–74 read below the equivalent of a sixth-grade level — so this range maximizes reach without dumbing down ideas.
- **Lowering reading grade works because it cuts extraneous cognitive load, not because readers are unintelligent.** Experts and educated readers comprehend, retain, trust, and rate authors as *more* intelligent when prose is simpler (Oppenheimer 2006; processing-fluency research). Simplicity is a delivery property, not a content property — you simplify the *language*, not the *idea*.
- **Grade level alone is a necessary but insufficient target.** A 2024 randomized trial of ~2,235 adults (Mac et al., *J Gen Intern Med*) found that manipulating reading grade *in isolation* did not improve knowledge, reading ease, acceptability, or trust; coherence, logical flow, concrete language, and story structure matter as much as sentence and word length. The grading rubric below therefore enforces both numeric readability thresholds *and* structural/clarity checks.

## Key Findings

1. **The defensible numeric sweet spot is FK Grade 7–9 / Reading Ease 60–70**, anchored to the documented reading level of the average adult and to mass-market publishing norms.
2. **Average adults read well below their nominal education level.** US studies put the average at 7th–8th grade; 54% of US adults read below a sixth-grade equivalent. Writing to the audience's *maximum* capacity is a mistake — even PhDs prefer and learn better from simpler prose because comprehension is about cognitive load, not capacity.
3. **The best writers already write simply.** Hemingway scores ~grade 4–5; bestselling fiction clusters at grades 4–9; top newspapers target ~grade 8–11.
4. **Complex language backfires.** Oppenheimer's Ig-Nobel-winning study showed needlessly complex vocabulary makes authors seem *less* intelligent, mediated by processing fluency. Fluent (easy-to-process) text is judged more true, more trustworthy, and more persuasive (Reber & Schwarz 1999).
5. **Cognitive Load Theory and working-memory limits give the mechanism.** Reduce extraneous load; respect the ~4-chunk (Cowan) / 7±2 (Miller) working-memory ceiling by limiting ideas per sentence.
6. **The curse of knowledge is the root cause of expert overcomplication** (Heath brothers; Pinker), and is beaten only by deliberately transforming ideas — the Feynman technique being the canonical method.
7. **Stories are a comprehension and memory technology.** A 2021 meta-analysis of 33,000+ readers found narratives are understood and recalled significantly better than expository text; Donald Miller's StoryBrand operationalizes this for messaging ("if you confuse, you lose").
8. **Readability formulas have real limits** — they don't measure coherence, logic, or actual comprehension — so any rubric must pair them with structural checks.

## Details

### 1. Readability science and reading-grade targets

**Flesch Reading Ease (FRE)** scores 0–100 (higher = easier): 90–100 = ~5th grade; 60–70 = 8th–9th grade ("plain English," understood by most adults); 30–50 = college; 0–30 = graduate/professional. The companion **Flesch–Kincaid Grade Level (FKGL)** outputs a US grade directly. Formula: `FKGL = 0.39×(words/sentences) + 11.8×(syllables/words) − 15.59`. Reader's Digest scores ~65 FRE; Time ~52; Harvard Law Review low 30s. FKGL is calibrated to roughly 75% comprehension; SMOG to 100% comprehension (so SMOG runs ~2–3 grades higher).

**What grade is "ideal"?** For a general audience, the consensus target is **FKGL 7–9 / FRE 60–70**. Tools and standards converge here: Hemingway defaults to grade 9 ("the average for adults in the United States"); readability vendors recommend grade 7–9; health authorities recommend patient material at **6th–8th grade or below** — specifically, the AMA, NIH, and CDC recommend public medical information be written at no higher than an eighth-grade reading level, and the Agency for Healthcare Research and Quality recommends grade 5–6 for low-literacy audiences.

**The average adult reads at ~7th–8th grade.** Per The Literacy Project and OECD PIAAC data, "the average American reads at the 7th- to 8th-grade level." A March 2020 Gallup analysis (based on US Department of Education PIAAC data, 2012–2017) found that "more than half (54%) of Americans between the ages of 16 and 74 read below the equivalent of a sixth-grade level," equating to roughly 130 million adults with low literacy (APM Research Lab, 2022); roughly 1 in 5 reads below 3rd grade. Importantly, the PIAAC program itself discourages strict grade-level equivalence, but the practical implication holds: a large share of any general audience will struggle above 8th grade.

**Why write below the audience's maximum capacity — even for experts?** Because comprehension is governed by *cognitive load*, not raw ability. A famous 1947 split-run newspaper experiment (Donald Murphy, *Wallace's Farmer*; reported in *What Farmers Read and Like*, 1962) found that reducing an article from 9th- to 6th-grade level raised readership 43% for an article on "nylon" and 60% for an article on corn — a gain of 42,000 readers in a circulation of 275,000. Flesch and Gunning found mass-market magazines at 6th grade circulated 10×+ those at 12th grade. Lower grade level = faster reading, higher completion, better recall — for everyone.

**What top writers and outlets actually score:**
- **Hemingway**: *The Old Man and the Sea* ≈ grade 4–5. Bestselling fiction (Shane Snow/Contently analysis) clusters at grades 4–9; Rowling, Austen, King, Tolkien, Cormac McCarthy all land at pre-teen/early-teen levels; none of the literary greats analyzed wrote above 9th grade.
- **Newspapers**: historically reduced from ~16th to ~11th grade by Flesch/Gunning's work; the *Wall Street Journal* was brought from grade 14 to grade 11 (Gunning's consulting); AP-style journalism conventionally targets ~8th grade. (Estimates for the *New York Times* vary widely by method — from ~grade 8–10 in several analyses to grade 14.5 in one software-vendor analysis — which itself illustrates formula instability.)

**Other formulas:**
- **SMOG** (McLaughlin 1969): counts polysyllabic (3+ syllable) words; "gold standard" in healthcare; calibrated to 100% comprehension, so reads ~2–3 grades higher than FKGL.
- **Gunning Fog**: `0.4×(words/sentence + 100×(complex words/words))`; outputs years of education; good for business/journalism; fog index 12 = high-school senior.
- **Dale–Chall**: scores against a list of ~3,000 words familiar to 4th graders — captures *vocabulary familiarity* rather than syllable count; favored for educational materials.
- **Coleman–Liau** and **ARI**: use *characters* per word instead of syllables (easier to compute); ARI built for the US Army/typewriters; both useful for technical text and tend to give lower grades than FK on technical documents.

**Limitations and critiques (critical for rubric design):** Formulas measure only two surface proxies — sentence length and word length/syllables — and **ignore coherence, logical flow, cohesion, organization, reader background knowledge, and actual comprehension**. Britton & Gülgöz (1991) showed that repairing *semantic coherence* improved comprehension while *not* changing the readability-formula score, whereas shortening words/sentences improved the score but *not* comprehension. Texas (1990) and California (1987) banned manipulating textbooks to hit formula targets because doing so often made texts *less* readable (Armbruster et al. 1985). Coh-Metrix and Latent Semantic Analysis were developed precisely to capture the coherence dimension formulas miss. **Bottom line: hit the numbers, but never let the numbers override coherence.**

### 2. Cognitive Load Theory and comprehension

**John Sweller's Cognitive Load Theory** (1988; Sweller, van Merriënboer & Paas 2019) divides mental effort into:
- **Intrinsic load** — inherent difficulty of the material (the idea itself).
- **Extraneous load** — load imposed by *how* it's presented (bad wording, clutter, jargon). This is what writers control and must minimize.
- **Germane load** — effort devoted to building durable understanding (schemas).
The key prescription: **reduce extraneous load so working memory is freed for germane processing.** Complex sentences, jargon, and poor structure are pure extraneous load. Empirically, Sweller et al. (2019) found that reducing extraneous load reduces total cognitive load and improves learning.

**Working-memory limits** set the ceiling. Miller's "magical number seven, plus or minus two" (1956) is the famous figure, but Cowan (2001) showed the true limit — when rehearsal and chunking are controlled — is closer to **4±1 chunks**; young adults recall only 3–4 longer verbal chunks (idioms/short sentences). Implication: **limit each sentence to roughly one main idea**, because a 40-word multi-clause sentence overflows the buffer before the reader reaches the period.

**Oppenheimer's "erudite vernacular" study** (2006, *Applied Cognitive Psychology* 20:139–156; Ig Nobel Prize): across five experiments with Stanford undergraduates, deliberately swapping in longer words (e.g., from a thesaurus) made authors be judged **less** intelligent. Of 110 undergraduates polled, when asked "Have you ever changed the words in an academic essay to make the essay sound more valid or intelligent by using complicated language?", 86.4% admitted to having done so — yet the strategy backfired. The effect was **mediated by processing fluency** — and Experiment 4 showed even hard-to-read *fonts* made authors seem less intelligent. Conclusion: "write clearly and simply… and you'll be more likely to be thought of as intelligent."

**Processing fluency** research (Reber & Schwarz 1999; Alter & Oppenheimer 2009) shows that **ease of processing is misattributed to truth, quality, and trustworthiness.** Fluently processed statements are judged more true; plain-language health materials generate "more favorable evaluations, greater trust and stronger reactions." Bullock, Shulman & Huskey (2021) found narratives persuade *because* they are easier to understand — processing fluency is the mechanism.

### 3. The curse of knowledge and expert communication

The **curse of knowledge** (coined by economists Camerer, Loewenstein & Weber, 1989; popularized by Chip & Dan Heath, *Made to Stick*, 2007) is the cognitive bias whereby, once you know something, you cannot reconstruct what it's like not to know it. The Heaths illustrate it with **Elizabeth Newton's 1990 Stanford "tappers and listeners" experiment**: across 120 songs tapped out, tappers predicted the odds listeners would identify the tune were ~50%, but listeners guessed only 2.5% — just 3 of 120 songs. Their antidote is the **SUCCESs** checklist — Simple, Unexpected, Concrete, Credible, Emotional, Stories.

**Steven Pinker** (*The Sense of Style*, 2014; "Why Academics Stink at Writing") calls the curse of knowledge "the single best explanation… of why good people write bad prose." Experts think in abstract "chunks" and functional labels that are second nature to them but opaque to readers, and they fail to spell out jargon, logic, or detail. He also flags self-conscious hedging ("somewhat, comparatively"), "zombie nouns," and clichés.

**Simple vs. simplistic.** The masters' distinction: simplify the *expression* while preserving the *idea's* integrity. As Hemingway put it: "Know how complicated it is and then state it simply." Simplistic = removing necessary nuance; simple = removing unnecessary friction.

### 4. Masters of simple-yet-deep explanation

- **Richard Feynman** ("The Great Explainer"): the **Feynman Technique** — (1) pick a concept, (2) explain it in plain language as if teaching a child/freshman, (3) find the gaps where you stumble or resort to jargon, (4) return to the source and re-simplify, iterating. The animating principle (often attributed to Einstein): "If you can't explain it simply, you don't understand it well enough." Simplicity is a *proxy for understanding*; it forces active recall, elaboration, and metacognition.
- **3Blue1Brown / Wired's "5 Levels"**: exemplars of layered explanation — start concrete and visual, add complexity only as scaffolding allows.
- **Hemingway's prose principles**: short sentences, short common words, active voice, cut adjectives/adverbs. Operationalized by the **Hemingway App**, which flags hard sentences (yellow/red), passive voice, adverbs, and complex-word alternatives, and defaults to a grade 9 target.
- **Plain Language movement**: the US **Plain Writing Act of 2010** requires federal agencies to write "clear Government communication that the public can understand and use." plainlanguage.gov's Federal Plain Language Guidelines prescribe: everyday words, short sentences, active voice, personal pronouns, bullet lists, logical organization, define necessary technical terms. Over 900 plain-language laws now exist in the US; the movement is global. Pinker and the guidelines agree plain ≠ dumbed-down.

### 5. Simplicity in storytelling specifically

- **Story superiority in memory**: Mar, Li, Nguyen & Ta (*Psychonomic Bulletin & Review* 2021;28(3):732–749) conducted a meta-analysis and reported: "Based on over 75 unique samples and data from more than 33,000 participants, we found that stories were more easily understood and better recalled than essays." A 1980 UC study found narrative texts were read ~2× faster yet recalled ~2× better than encyclopedic text; narrativity correlated 0.92 with recall. Stories map onto how humans experience the world (goal-directed, causal, emotional), so they impose less extraneous load and create more retrieval hooks.
- **Donald Miller / StoryBrand**: the core thesis — **"If you confuse, you lose"; "the answer to confusion is always no."** Miller argues the brain burns ~600–800 calories/day and conserves energy by tuning out anything that isn't simple or survival-relevant: "the human brain… is drawn toward clarity and away from confusion." Communicate "at zero cognitive load"; make the customer the hero, the brand the guide; cut your message in half. Story acts as a "sense-making mechanism" that "puts everything in order so the brain doesn't have to work."
- **Simplicity ≠ loss of depth**: Miller frames it well — "Simplicity is what masters create after they've burned through the complexity insecure amateurs use to convince people they're smart." Depth is preserved through *structure and sequencing* (start shallow, lead to the deep end), concrete examples, and analogy — not through dense syntax.

### 6. Actionable thresholds and metrics (research-backed numeric targets)

| Metric | Target | Basis |
|---|---|---|
| **Flesch–Kincaid Grade Level** | **7–9** (default); 6–8 for persuasion/marketing; ≤6 for low-literacy/safety | Average adult reads grade 7–8; Hemingway default grade 9 |
| **Flesch Reading Ease** | **60–70+** ("plain English") | Standard "easy for most adults" band |
| **Average sentence length** | **14–20 words** (≤15 ideal); hard cap ~25; flag/break anything >25 | American Press Institute: 14 words ≈ >90% comprehension; 43 words ≈ <10%. Martin Cutts (*Oxford Guide to Plain English*) & Flesch recommend 15–20; GOV.UK caps at 25 |
| **Sentence-length variation** | Mix short (≤10) and medium (10–20); vary rhythm | Monotone length reduces engagement |
| **Ideas per sentence** | ~1 main idea | Cowan 4±1 working-memory limit |
| **Word length** | Prefer 1–2 syllable words; replace 3+ syllable words where a shorter synonym exists | Syllables drive FK/SMOG difficulty |
| **Passive voice** | **<10%** of sentences | Plain-language standards; MS Word/GOV.UK guidance |
| **Adverbs** | Minimize (Hemingway flags); prefer strong verbs | Hemingway/Stephen King principle |
| **Paragraph length** | Keep short; flag paragraphs >80 words on web; one idea per paragraph | Web readability/cognitive-load guidance |
| **Active voice** | **>50%** (ideally far higher) | Federal Plain Language Guidelines |
| **Jargon/complex words** | Define on first use or replace; avoid undefined acronyms | plainlanguage.gov |

**Tools:** Hemingway App (grade level via ARI-style metric; passive-voice, adverb, hard-sentence flags; default grade 9, with "Accessible"/"Default"/"Technical" modes); Microsoft Word readability statistics (FRE, FKGL, % passive); FK/FRE/SMOG/Gunning Fog/Dale–Chall/Coleman–Liau/ARI calculators; Coh-Metrix (coherence/cohesion, beyond surface formulas).

**Crucial caveat for any rubric (decision-changing):** Mac, Ayre, McCaffery, Boroumand, Bell & Muscat, "The Readability Study" (*Journal of General Internal Medicine* 2025;40(8):1820–1828) — a 4-arm online RCT conducted in Australia (31 Jul–20 Sep 2023, n≈2,235 adults) — randomized health information about sciatica and knee osteoarthritis to grade 8, 10, 12, or 14 reading levels (SMOG-revised, holding content, length, tone, and formatting constant). It found **no significant difference in knowledge (p=0.06), perceived reading ease (p=0.14), acceptability (p=0.09), or trustworthiness (p=0.60)** across the four grade levels, and no interaction with health literacy (lower grade level did not reduce literacy-related disparities). The authors concluded there is "limited value in reducing grade reading level without attention to other health literacy principles" and that readability scores "should be interpreted with caution as a proxy for plain language." **This means a grading prompt that optimizes only FK grade will hit the target while potentially failing the actual goal.** Numeric thresholds must be enforced *alongside* coherence, logical flow, concreteness, and structure checks. (Caveat within the caveat: the trial's lowest level was grade 8 — effects might differ at grade 5–6 — and it deliberately stripped out the diagrams/formatting changes that real-world simplification usually bundles in, which may explain the null result.)

## Recommendations (a staged grading rubric with iterate-to-threshold loops)

**Stage 0 — Set the target by audience.** Default FKGL 7–9 / FRE 60–70. Choose FKGL 6–8 for marketing/persuasion or broad consumer reach; FKGL ≤6 / FRE ≥70 for low-literacy, safety-critical, or ESL audiences; allow FKGL up to 10–12 *only* for genuinely expert/technical audiences, and even then enforce all structural checks.

**Stage 1 — Measure (compute and log).** FKGL, FRE, average sentence length, % sentences >25 words, % passive voice, adverb count per 100 words, average paragraph length, count of undefined jargon/acronyms, count of 3+ syllable words with simpler synonyms.

**Stage 2 — Score against thresholds.** PASS requires ALL of: FKGL within target band; FRE ≥60 (or audience-appropriate); avg sentence 14–20 words; zero sentences >35 words and <10% >25 words; passive voice <10%; active voice >50%; no undefined jargon/acronyms; paragraphs single-idea and (for web) <80 words.

**Stage 3 — Structural/coherence checks (the part formulas miss).** Verify: (a) one clear main idea per paragraph; (b) explicit logical connectives between ideas (because, so, but, therefore); (c) concrete examples or analogies for every abstract concept; (d) a narrative or problem→solution arc where appropriate; (e) the "curse-of-knowledge" test — would a smart non-expert follow every step without a gap? (f) nothing necessary to the explanation has been cut (completeness preserved).

**Stage 4 — Rewrite loop.** If any check fails, rewrite the offending segments (split long sentences; replace complex words with the simplest exact synonym; convert passive to active; add a connective, example, or analogy; define jargon) and **re-run Stages 1–3. Iterate until all numeric thresholds AND all structural checks pass**, or until further simplification would damage accuracy/nuance (the "simple, not simplistic" stop condition).

**Stage 5 — Final completeness/beauty gate.** Confirm the piece still *fully* explains the subject (no nuance sacrificed for score), reads with varied rhythm (not staccato), and uses the Feynman test: could the author defend that they understand it well enough to explain it this simply?

**Benchmarks that change the recommendation:** If the audience is verified expert-only, raise the FKGL ceiling to 10–12 but keep sentence-length, passive-voice, coherence, and jargon-definition checks. If comprehension testing (e.g., reader quizzes) shows no gain from further grade reduction — as the 2024 RCT implies below grade 8 — stop lowering grade and invest the effort in coherence, structure, and concrete examples instead.

## Caveats
- **Readability formulas are surface proxies.** They don't measure coherence, logic, argument quality, or true comprehension (Britton & Gülgöz 1991; Armbruster et al. 1985). Optimizing them in isolation can *reduce* real readability. Always pair with coherence/structure checks.
- **Causal evidence for a single "magic" grade is weak.** The strongest recent experiment (Mac et al. 2024 RCT) found grade level alone, manipulated in isolation, did not move knowledge or trust — the benefits attributed to "simplification" in older studies likely came from bundled changes (diagrams, formatting, content) rather than grade level per se.
- **Formula outputs vary by tool.** The same text can score several grades apart across calculators (and the NYT estimates above ranged from grade 8 to 14.5), and syllable counting is ambiguous. Use one consistent engine and treat scores as ranges, not precise truths.
- **Some quoted figures come from vendor/marketing sources** (Hemingway, Readable, readability-tool blogs) rather than peer-reviewed studies; the author-grade-level analyses (Shane Snow) are illustrative, not academic. The cognitive-science claims (Sweller, Miller, Cowan, Oppenheimer, Reber & Schwarz, the Mar et al. narrative meta-analysis) are peer-reviewed and robust.
- **Genre matters.** Literary fiction, poetry, and some technical/legal writing legitimately deviate from these targets; the rubric is optimized for *explaining complex things clearly*, not for all writing.
- **"If you confuse, you lose" is a craft heuristic**, well-supported by cognitive-load and fluency research, but Miller's specific "calorie" figures are rhetorical illustrations rather than precise neuroscience.
