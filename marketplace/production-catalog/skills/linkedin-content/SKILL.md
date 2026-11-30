---
name: linkedin-content
description: "Write, edit or review a LinkedIn post: story, how-to, carousel, video script or poll. Use whenever the user wants a LinkedIn post, asks if their draft is good, or wants a blog or talk turned into posts."
license: MIT
metadata:
  version: 1.0.0
  author: Alireza Rezvani
  category: marketing
  updated: 2026-08-25
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `references/accessibility_and_inclusion.md`
- `references/hook_and_fold_mechanics.md`
- `references/post_formats_canon.md`
- `references/repurposing_discipline.md`
- `assets/example_post.md`
- `assets/post_templates.md`
- `scripts/format_picker.py`
- `scripts/post_linter.py`
- `scripts/repurpose_splitter.py`

Save the scripts together in one folder before running them.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.



References to other skills (paths starting with `../` or naming another skill) are left as written; they resolve to that skill's own staged file in the catalog.


# LinkedIn Content — format, draft, lint

The post is not the deliverable; the specific thing only this person can say is. The scripts
handle format choice, mechanical faults, and de-duplication. The interesting part — what
actually happened and what it cost — comes from the user, and cannot be generated.

## Workflow

**1. Check the brief exists.** If there is no positioning brief, offer `linkedin-strategy`
first as a question. Posts without pillars are noise. Never chain silently.

**2. Pick the format from the material, not from fashion.**

```bash
python3 the `scripts/format_picker.py` section below --goal authority --material data --material tutorial \
  --minutes 120 --output human
```

Exit 0 recommends / 2 asks when the top two are within a point (tie-break on which one they
would enjoy making — the one they repeat beats the one that scores higher once) / 3 no fit,
go get material. It refuses video with no camera and no footage, and a poll with no real
decision behind it.

**3. Draft.** Interview for specifics before writing a line: the number, the mistake, the
sentence someone said. Then write to the fold — **the first ~140 characters are the whole
post for most readers**, and a sentence must complete inside them.

**4. Lint before it ships.**

```bash
python3 the `scripts/post_linter.py` section below --input draft.md --has-image --output human
```

Exit 0 SHIP / 2 REVISE (or any blocking finding) / 3 REWRITE. Blocking findings have named
consequences: over the 3,000-character cap; engagement bait, named as demoted content in the
Professional Community Policies; Unicode pseudo-bold, which screen readers announce as
mathematical symbols and search does not index as words. Two passes is normal; the stop
condition is exit 0 or a stated decision to accept a warning.

**5. Repurposing.** Split a source and keep the ledger — it prevents the specific recurring
failure of the same idea going out three times over eight months. Commit it alongside the
source; it is project state, not a cache. Every unit is source material, not a post: add the
sentence only the author can write — what it cost, or what they would do differently.

```bash
python3 the `scripts/repurpose_splitter.py` section below --input talk.md --ledger .linkedin-ledger.json --output human
python3 the `scripts/repurpose_splitter.py` section below --input talk.md --ledger .linkedin-ledger.json --record 2 --posted-on 2026-08-25
```

## Rules

- **Never fabricate a number, a client, a result, or a quote.** Not one, not as a placeholder.
- **Write to the mobile fold.** A sentence completes before character 140.
- **Links in the first comment**, and say so in the post.
- **No Unicode pseudo-bold, ever.** It is an accessibility failure, not a style choice.
- **Alt text on every image; captions on every video.** LinkedIn does not add them for you.
- **No engagement bait.** Ask the question the post actually earned.
- **The author reads every line before it ships.** They are the author of record.

## Scripts

| Script | Role |
|---|---|
| the `scripts/post_linter.py` section below | 0-100 across mechanics / hook / integrity / accessibility; blocking findings for the cap, bait, and pseudo-bold. |
| the `scripts/format_picker.py` section below | Ranks nine native formats against goal, material, and minutes; refuses camera-less video and decision-less polls. |
| the `scripts/repurpose_splitter.py` section below | Splits a source into standalone units, scores them, and skips anything already in the reuse ledger. |

## References and assets

- the `references/hook_and_fold_mechanics.md` section below — the first 140 characters, and the openers to delete on sight (7 sources)
- the `references/post_formats_canon.md` section below — what each native format is good at, and the carousel trap (7 sources)
- the `references/repurposing_discipline.md` section below — standalone units, the reuse ledger, source types and their risks (7 sources)
- the `references/accessibility_and_inclusion.md` section below — pseudo-bold, alt text, captions, and why they are blocking (7 sources)

- the `assets/post_templates.md` section below — five worked post shapes with the hook already doing its job
- the `assets/example_post.md` section below — a post that passes the linter, annotated

## Distinct from

- **`linkedin-strategy`** — decides what the posts are about. This writes them.
- **`linkedin-engagement`** — comments and DMs. A comment is a different craft with a
  different budget; it lives there.
- **`marketing-skill/copywriting` / `content-humanizer`** — general copy and de-AI passes.
  Reach for those for tone; this one owns LinkedIn's mechanics and its accessibility floor.

---

**Version:** 1.0.0

## references/accessibility_and_inclusion.md (inlined)

# Accessibility and Inclusion — the part of LinkedIn craft nobody audits

LinkedIn is a professional network, which means a meaningful fraction of your
audience uses assistive technology at work — screen readers, captions,
magnification, high-contrast modes. It also means the accessibility failures in
LinkedIn posts are unusually visible, because they are almost all self-inflicted
by formatting tricks people adopt for reach.

`post_linter.py` treats two of these as blocking findings. This document is why.

---

## 1. Unicode pseudo-bold is the big one — blocking

LinkedIn does not support rich text in posts, so people paste text through "bold
text generators". Those tools do not bold anything. They substitute the Latin
letters for characters from the **Mathematical Alphanumeric Symbols** block
(U+1D400-U+1D7FF), which are visually similar and semantically unrelated.

What actually happens:

- **Screen readers** announce them individually as mathematical symbols —
  "mathematical sans-serif bold small a, mathematical sans-serif bold small b" —
  or skip them entirely, depending on the reader and its verbosity settings.
  A "bolded" heading becomes noise or silence.
- **Search** does not index them as the words they resemble. Your post about
  𝗸𝘂𝗯𝗲𝗿𝗻𝗲𝘁𝗲𝘀 does not match a search for kubernetes.
- **Copy-paste** into any system with real text handling produces mojibake.
- **Translation** fails.

There is no version of this that is worth it. Emphasis on LinkedIn comes from
line breaks, word order, and putting the important thing first — the same tools
every writer had before bold existed.

The same applies to fullwidth characters (Ａ-ｚ) and enclosed alphanumerics.

## 2. Alt text on images — LinkedIn supports it and will not write it

LinkedIn offers an alt-text field on image uploads. It is not filled in for you
and it is easy to skip.

Writing it well takes one sentence and one rule: **describe what the image
communicates, not what it is.** "Chart" is useless. "Line chart: median
onboarding time falling from 41 days in March to 4 days in July" is the whole
content of the image, delivered to someone who cannot see it — and, incidentally,
to anyone whose image failed to load.

For a document carousel, upload a real PDF with selectable text rather than
exported images. The text layer is what makes the slides readable to assistive
technology at all.

## 3. Video captions — the floor, and also just correct

Most feed video is watched sound-off, so captions serve everyone. LinkedIn
provides auto-captions with an editing step. **The editing step is not optional**:
auto-captioning mangles exactly the domain vocabulary your post is about, and an
uncorrected caption track is worse than none because it looks like a caption
track.

WCAG 2.2 SC 1.2.2 (Captions, Prerecorded) is the standard, and for a professional
audience it is also the polite minimum.

## 4. Emoji load — warning, not blocking

Emoji are read aloud by name. A bullet list built from 🔥 emoji becomes "fire,
fire, fire". A handful is fine and can even help structure. Fifteen makes a post
tiring to hear.

Where emoji do useful work: as list markers (one per line, consistently), or as a
segment separator in a headline. Where they do not: decoration, emphasis, or
replacing words.

## 5. ALL-CAPS lines — warning

Some screen readers spell out all-caps words letter by letter, treating them as
initialisms. A full line of capitals becomes an alphabet recital. Sentence case,
with the emphasis carried by the words.

## 6. Colour and contrast in carousels and images

If you make slides:

- Do not encode meaning in colour alone (WCAG 1.4.1). If the red bar is the bad
  one, label it.
- Body text on a slide needs 4.5:1 contrast against its background (WCAG 1.4.3);
  large text needs 3:1.
- Slide text should be large enough to read on a phone at feed size. If you have
  to zoom to read your own slide on your own phone, it is too small.

## 7. Plain language is an accessibility feature

Not only for non-native readers, though that is a large part of a global
professional audience. Dense sentences with three subordinate clauses are harder
for everyone, and much harder for anyone reading through a screen reader with no
ability to skim back.

Practical version: short sentences, one idea per paragraph, expand an acronym the
first time. This is the same advice as good writing, which is convenient.

## 8. What this costs

About four minutes per post: write the alt text, check the captions, do not paste
through a bold generator. It is the cheapest quality signal available and almost
nobody does it, which means it is also differentiating.

---

## Sources

1. W3C. **Web Content Accessibility Guidelines (WCAG) 2.2** — SC 1.1.1 (Non-text
   Content), 1.2.2 (Captions, Prerecorded), 1.4.1 (Use of Color), 1.4.3
   (Contrast Minimum).
2. Unicode Consortium. **Unicode Standard, Chapter 22 / Mathematical Alphanumeric
   Symbols (U+1D400-U+1D7FF)** — what these characters are actually for, and the
   explicit note that they are not styled Latin letters.
3. WebAIM. **Screen Reader User Survey** (recurring) — how screen-reader users
   actually navigate, and the cost of non-semantic text substitutes.
4. LinkedIn Help. **"Add alternative text to images"** and LinkedIn's video
   captioning documentation — what the platform supports.
5. LinkedIn. **Accessibility statement / LinkedIn Accessibility** — the
   platform's own commitments and the assistive-technology surfaces it supports.
6. Nielsen Norman Group. **"Plain Language Is for Everyone, Even Experts"** —
   comprehension gains from plain language across expertise levels.
7. Deque / axe accessibility documentation on **text alternatives and meaningful
   sequence** — practical guidance for writing alt text that carries the content
   rather than naming the object.

## references/hook_and_fold_mechanics.md (inlined)

# Hook and Fold Mechanics — the first 140 characters decide everything else

LinkedIn truncates a post in the feed. On mobile that happens around 140
characters, on desktop around 210, and the reader's decision to press "…see more"
is made entirely on what is above that line. Everything you wrote below it is
conditional on those two sentences.

This is not a copywriting flourish. It is the single structural constraint the
platform imposes on text, and most posts ignore it.

---

## The numbers

| Limit | Value | Confidence |
|---|---|---|
| Post hard cap | 3,000 characters | 🟡 third-party documented, stable |
| Mobile fold ("…see more") | ~140 characters | 🟡 varies with viewport and locale |
| Desktop fold | ~210 characters | 🟡 |
| Highest median engagement band | ~1,300-2,500 characters | 🟡 third-party studies |
| Comment character cap | 1,250 | 🟡 |

Mobile is the binding constraint. Write to 140 and desktop takes care of itself.

**On the engagement band:** it is a correlation in third-party data, not a rule.
Long posts are longer because people had more to say, and a 400-character post
with something specific in it beats a padded 1,800-character one every time.
`post_linter.py` reports the band as INFO, never as a defect.

## What a hook has to do

Not "be catchy". Three concrete jobs:

1. **Complete a thought inside the fold.** A truncated fragment gives the reader
   nothing to decide on. `post_linter.py` flags a post where no sentence ends
   before character 140.
2. **Create a specific gap.** Not a vague tease — a gap the reader can feel the
   shape of. "Our onboarding took six weeks. We got it to four days without
   hiring anyone." The gap is *how*, and it is specific enough to be worth the
   click.
3. **Signal who it is for.** A reader outside your audience should be able to
   skip cleanly. Trying to hook everyone is how a post hooks nobody.

## Hook shapes that work, and why

| Shape | Example opening | Why it works |
|---|---|---|
| **Number + reversal** | "Our onboarding took 6 weeks. We got it to 4 days without hiring anyone." | Concrete, and the reversal names the constraint people assume is binding |
| **The mistake** | "I spent five weeks automating the wrong step." | Costly-signal: admitting error is expensive, so it reads as true |
| **The measurement** | "Work-in-progress time was 6 days. Wait time between owners was 35." | The number does the work; no adjective required |
| **The sentence someone said** | "'Nobody believes the dashboard.' That was the actual problem." | Quoted speech is concrete and carries a voice |
| **The refusal** | "We deleted the kickoff call. 80% of accounts never needed it." | A decision with a consequence attached |

## Openers to delete on sight

`post_linter.py` flags these because they are the most-scrolled-past
constructions on the platform:

- "I'm excited to announce…" / "I'm thrilled…" / "I'm humbled…"
- "In today's fast-paced world…"
- "Quick thought:"
- Any opener whose first eight words would fit any post about anything.

The excitement openers have a specific problem: they put *your* feeling first and
the reader's interest second, in the two sentences where you can least afford it.
Announce the thing, then say why it mattered.

## Formatting inside the fold and below it

- **Line breaks are structure, not decoration.** Three to four lines per block.
- **Do not write in one-line paragraphs throughout.** The "broetry" cadence —
  every sentence its own paragraph — reads as formatted for an algorithm rather
  than for a person, and the linter flags six or more consecutive one-liners.
- **No Unicode pseudo-bold.** The "bold text generators" produce Mathematical
  Alphanumeric Symbols. Screen readers announce them character by character as
  mathematical symbols, and LinkedIn's search does not index them as words. This
  is a blocking finding in the linter, not a style preference — see
  `accessibility_and_inclusion.md`.
- **Links go in the first comment.** Say "link in the comments" in the post.

## The close

The end of a post is where a comment either happens or does not. Two failure
modes:

- **No invitation at all.** The post is complete, correct, and closed; the only
  available response is agreement.
- **A fake invitation.** "Thoughts?" and "Agree?" are engagement bait with a
  question mark. `post_linter.py` treats bait as blocking, and LinkedIn's
  Professional Community Policies name it as demoted content.

What works is a real question you would want answered, narrow enough that a
specific person has a specific answer: "What did the handoff cost you the last
time you measured it?"

## Editing pass

Three passes, in this order:

1. **Cut the first paragraph.** It is usually the throat-clearing. Check whether
   the post starts better at paragraph two — it does more often than not.
2. **Read the first 140 characters alone.** Would you press "see more"?
3. **Read it aloud.** Every sentence you stumble on is a sentence a reader
   stumbles on. This catches more than any linter.

---

## Sources

1. Nielsen Norman Group. **F-Shaped Pattern for Reading Web Content** (2006) and
   **"How People Read Online"** — scanning behaviour and the weight of the first
   visible lines.
2. Nielsen Norman Group. **"Microcontent: How to Write Headlines, Page Titles,
   and Subject Lines"** — front-loading for any truncated string.
3. Loewenstein, G. **"The Psychology of Curiosity: A Review and Reinterpretation."**
   *Psychological Bulletin*, 1994 — the information-gap theory that explains why a
   *specific* gap works and a vague tease does not.
4. Heath, C. & Heath, D. **Made to Stick** — concreteness, unexpectedness, and
   the curse of knowledge.
5. Zinsser, W. **On Writing Well** — cutting every word that does no work; the
   "cut the first paragraph" pass comes straight from here.
6. LinkedIn Engineering. **"Understanding feed dwell time to improve LinkedIn
   feed ranking."** — why holding attention past the fold is a measured
   objective, and why padding to game it is not.
7. LinkedIn. **Professional Community Policies** — engagement bait as named,
   demoted content.

## references/post_formats_canon.md (inlined)

# Post Formats Canon — what each native format is good at

Format is usually chosen by fashion. "Carousels are working right now" is the
single most common reason a person makes a carousel, and it is why most carousels
are a text post cut into slides.

The useful question is not which format performs best in general. It is which
format the material you actually have can support, in the time you actually have.

---

## The nine native formats

### Plain text post
**Good at:** stories, opinions, single ideas, anything where the words are the
point. The default, and it should be.
**Cost:** ~25 minutes including revision.
**Constraint:** one idea. If it needs two, it is two posts.

### Document post (PDF carousel)
**Good at:** step sequences, comparisons, data with structure, anything
inherently visual.
**Cost:** ~90 minutes.
**Constraints:** every slide must survive alone — most readers swipe two and
leave, so the payload cannot live on slide nine. Upload a real PDF with
selectable text rather than exported images: text is accessible, indexed, and
readable when a slide is zoomed. Slide one is the hook, and it is subject to the
same test as a text hook.

### Native video
**Good at:** demonstration, personality, anything where seeing it beats reading it.
**Cost:** ~120 minutes for anything watchable.
**Constraints:** captions are mandatory — most feed viewing is sound-off, and
captions are also the accessibility floor. Say the point in the first five
seconds; the fold applies to video too, it is just measured in seconds.

### Single image + text
**Good at:** one chart, one photo, one artifact. Announcements.
**Cost:** ~30 minutes.
**Constraint:** write alt text. LinkedIn supports it and does not generate it for
you. A chart with no alt text excludes readers and says nothing to anyone whose
image fails to load.

### Poll
**Good at:** settling a real question you will report back on.
**Cost:** ~10 minutes.
**Constraint:** `format_picker.py` refuses a poll without a declared decision.
A poll you do not follow up on is a reach trick with a two-week half-life, and
readers have learned to recognise it. The follow-up post — "here is what 400 of
you said, and here is what we changed" — is the actual content.

### Long-form article
**Good at:** the durable artifact. A link you will still send someone in two
years.
**Cost:** ~180 minutes.
**Constraint:** articles reach far fewer people than posts. Write one when the
artifact matters more than this week's impressions, and then mine it for posts.

### Newsletter issue
**Good at:** a returning readership.
**Cost:** ~150 minutes, plus a standing promise. See `newsletter_playbook.md`.

### Substantive comment on someone else's post
**Good at:** visibility from a standing start. The most under-rated format on the
platform and the cheapest by an order of magnitude.
**Cost:** ~6 minutes.
**Constraint:** it has to add something the original missed. Agreement is not a
comment.

### Repost with your own take
**Good at:** entering a conversation someone else started, with a position.
**Cost:** ~15 minutes.
**Constraint:** your take must be longer than "this". A bare repost spends your
credibility on someone else's idea and returns nothing.

---

## Choosing

`format_picker.py` scores goal fit against material fit and refuses what the time
budget cannot pay for. Two refusals are hard:

- **Video with no camera and no footage.** Not a judgement about your face; a
  refusal to plan work that will not happen.
- **A poll with no real decision behind it.**

When two formats score within a point, the tool asks rather than picking. The
tie-breaker is which one you would actually enjoy making, because the one you
repeat beats the one that scores higher once.

## The carousel trap

Carousels reliably out-perform on engagement rate in third-party data, which
produces a predictable failure: people convert text posts into carousels for the
reach and end up with ten slides carrying two slides of content.

The test: **could a reader get the value from slide one plus the caption?** If
yes, it is a text post and the extra nine slides are cost. If no — if the
sequence itself is the content — it is a carousel.

## Video captions are not optional

Beyond accessibility: the majority of feed video is watched sound-off. An
uncaptioned video is a silent film with no intertitles. LinkedIn offers
auto-captions with an edit step; the edit step is not optional either, because
auto-captions mangle exactly the domain terms your post is about.

## Cross-format sequencing

A single body of work supports a sequence, and the sequence out-performs any one
piece:

1. **Text post** with the specific finding (cheap, tests appetite)
2. **Carousel** with the full method, two weeks later, if the post landed
3. **Article or newsletter issue** as the durable artifact
4. **Comments** on other people's related posts throughout, linking nothing

Run the source through `repurpose_splitter.py` with a ledger so the same unit
does not go out twice under two different formats.

---

## Sources

1. Tufte, E. **The Visual Display of Quantitative Information** — data-ink ratio,
   the direct argument against a carousel slide that carries one sentence.
2. Tufte, E. **The Cognitive Style of PowerPoint** — the specific failure of
   slide sequences that fragment an argument into bullet residue.
3. Nielsen Norman Group. **"How People Read Online"** and mobile reading
   research — scanning and the cost of sequential reveal.
4. W3C. **Web Content Accessibility Guidelines (WCAG) 2.2**, SC 1.1.1 (Non-text
   Content) and 1.2.2 (Captions, Prerecorded) — the floor for images and video.
5. LinkedIn Help. **"Add alternative text to images"** and LinkedIn's video
   caption documentation — what the platform supports and what it does not do
   for you.
6. van der Blom, R. **Algorithm Insights** (annual) — 🟡 comparative format
   performance in public-post samples; directionally useful, not a specification.
7. Kleon, A. **Show Your Work!** — process content as the material most formats
   are actually best at carrying.

## references/repurposing_discipline.md (inlined)

# Repurposing Discipline — one idea, many surfaces, no duplicates

Repurposing is the highest-leverage move available to anyone who already produces
work: a talk, an article, a README, an internal write-up, a customer call you
took notes on. It is also the fastest route to a feed that feels like a rerun.

The discipline has two halves. One is mechanical — splitting a source into units
that can stand alone. The other is editorial, and it is the half that gets
skipped: **the first-person sentence only you can write.**

---

## What makes a unit standalone

`repurpose_splitter.py` scores four things, each 25 points:

1. **Length in range** (240-2,400 characters). Under 240 there is not room for a
   claim and its evidence; over 2,400 it wants splitting again.
2. **No dangling reference.** A unit that opens with "This meant that…" or "As we
   saw above" refers to something the reader never saw. This is the single most
   common defect in repurposed material and it is invisible to the author, who
   has read the source.
3. **Evidence present.** A number, a duration, a measurable detail. A unit
   carrying no evidence can still work as an opinion post, but it is a different
   kind of post and should be routed as one.
4. **Three or more substantive sentences.** Below that it is a note.

A unit failing 2 or 4 is disqualified regardless of its total score. A dangling
opener fails in the feed no matter how good the evidence beneath it is.

## The reuse ledger

This is the part that matters and the part no other repurposing workflow has.

Repurposing fails in one specific way: the same idea goes out three times over
eight months, and the audience notices before the author does. It happens because
the source is long, the good units are memorable, and eight months is longer than
anyone's memory of what they posted.

`--ledger` stores a normalised content hash of every unit marked as posted, with
the date. Used units are skipped by default and shown with their date on request.
It is a small file and it prevents a specific, embarrassing, recurring failure.

```bash
# Split, see what is available
python3 scripts/repurpose_splitter.py --input talk-transcript.md --ledger .linkedin-ledger.json

# After publishing unit 2, record it
python3 scripts/repurpose_splitter.py --input talk-transcript.md \
  --ledger .linkedin-ledger.json --record 2 --posted-on 2026-08-25
```

Commit the ledger alongside the source if the source lives in a repo. It is
project state, not a cache.

## What you always have to add

Every unit the splitter produces is **source material, not a post**. The tool
will not write the missing part and should not: it is the only genuinely new
thing in a repurposed post.

The missing part is one of three sentences:

- **What it cost.** "We spent five weeks automating the wrong step."
- **What you assumed.** "I thought the delay was engineering capacity."
- **What you would do differently.** "I would instrument the handoffs first now."

A repurposed post without one of these reads as a summary of something else,
because that is what it is.

## Source types and what they yield

| Source | Typical yield | The specific risk |
|---|---|---|
| Conference talk transcript | 4-8 units | Spoken asides do not survive as text; the connective tissue is all dangling references |
| Long article / essay | 3-6 units | Sections written to build on each other rarely stand alone |
| Technical README or docs | 2-4 units | Instructional voice; needs the "why we needed this" frame added |
| Internal post-mortem | 2-5 units | **Consent and confidentiality first.** Anonymise, or get sign-off, or do not |
| Customer conversation notes | 1-3 units | Never quotable without permission. The pattern is publishable; the customer is not |
| Podcast appearance | 3-6 units | You do not own the recording; check before quoting at length |

## Cross-platform, not just within LinkedIn

The same source usually supports a LinkedIn post, a longer piece somewhere you
own, and a talk proposal. Sequence matters:

**LinkedIn first when** you want to test whether anyone cares before investing the
long-form time. The post is cheap and the response is informative.

**Owned platform first when** the artifact is the point and LinkedIn is
distribution. Publish there, then post the strongest unit on LinkedIn with the
link in the first comment.

What does not work is publishing the identical text in both places on the same
day. LinkedIn readers who follow you elsewhere see a duplicate, and the
LinkedIn version carries the link penalty for no gain.

## Frequency

A single strong source can carry a month of posting. It should not carry a
quarter. The signal that you have over-mined a source is that the units start
needing more setup than payload — that is the ledger telling you to go do
something new and write about that instead.

---

## Sources

1. Kleon, A. **Show Your Work!** — process as publishable material, and the case
   for surfacing the same work repeatedly in different forms.
2. Handley, A. **Everybody Writes** — repurposing as an editorial discipline
   rather than a content-volume tactic.
3. Vaynerchuk, G. **Jab, Jab, Jab, Right Hook** — platform-native adaptation;
   the same idea has to be re-formed, not re-pasted.
4. Nielsen Norman Group. **"How People Read Online"** — why a unit that assumes
   prior context fails for a scanning reader who has none.
5. Google Search Central. **Duplicate content guidance** — the mechanics of
   cross-posting identical text, and why canonical placement matters for anything
   you also own.
6. Ebbinghaus, H. **Über das Gedächtnis** (1885), forgetting curve — the
   empirical case for deliberate repetition, and the reason it must be spaced
   and varied rather than repeated verbatim.
7. LinkedIn. **Professional Community Policies** — repetitive posting of the same
   content is named as spam behaviour; the ledger is how you stay clear of it.

## assets/example_post.md (inlined)

# Worked Example — a post that passes the linter

The post below scores 98/100 in `post_linter.py` with one INFO finding (it sits below the
1,300-2,500 character band, which is not a defect). Annotations follow.

---

Our onboarding took 6 weeks. We got it to 4 days without hiring anyone.

The bottleneck was not the product. It was that three different teams each owned
one step and none of them owned the handoff.

What we changed:

1. One named owner for the whole path, not per step. Every stall now has someone
   whose week it ruins.
2. We deleted the "kickoff call" and replaced it with a 4-question form. 80% of
   accounts never needed the call.
3. We stopped treating the CRM stage as the source of truth and started measuring
   the customer's first real use.

The part I got wrong: I assumed the delay was engineering capacity. It was
handoffs. We spent five weeks building automation for the wrong step before
anyone measured where the time actually went.

If you are staring at a slow onboarding number, measure the wait between steps
before you optimise any single step. That is where ours was hiding.

What did the handoff cost you the last time you measured it?

---

## Why it passes

**Hook (first 140 characters).** Two complete sentences land inside the mobile fold, both
carrying numbers, and the second names a constraint people assume is binding — "without
hiring anyone". A reader decides on those two sentences alone.

**Specificity throughout.** 6 weeks, 4 days, 80%, five wasted weeks. Every number is one the
author could be challenged on, which is exactly why they carry weight.

**The admission.** "The part I got wrong" is the load-bearing paragraph. It is expensive to
write, which is why it reads as true, and it is the paragraph practitioners reply to.

**Structure.** Seven blocks, none longer than four lines. Numbered list where the content is
a sequence. No Unicode pseudo-bold, no emoji, no hashtags — none of which are required.

**The close.** A real question with a specific answer available only to someone who has
measured the same thing. Not "thoughts?".

**No link in the body.** If there were a write-up, it goes in the first comment with "link
in the comments" in the post.

## Run it yourself

```bash
python3 ../scripts/post_linter.py --sample --output human
```

## assets/post_templates.md (inlined)

# Post Shapes

Five structures, each with the hook already doing its job. They are scaffolding, not
templates to fill and ship — the specific detail is the post, and it has to be yours.

Every one of these assumes: a sentence completes inside the first ~140 characters, links go
in the first comment, no Unicode pseudo-bold, and a real question at the end.

---

## 1. The measurement that changed our mind

Best for: `trust`, `authority`. Format: text post or carousel.

```
[The number nobody believed.]
[The instinct everyone had, named fairly.]

What we actually measured:
[The two figures that reframed it.]

[What we changed - three items, each with a consequence.]

The part I got wrong:
[The thing you spent time on before measuring.]

[A question aimed at someone facing the same measurement.]
```

Why it works: the hook is a number and a reversal. The "part I got wrong" is a costly
signal — admitting error is expensive, which is why it reads as true.

---

## 2. The decision, with the cost attached

Best for: `thought-leadership`. Format: text post.

```
[We stopped doing X.] [The consequence, quantified.]

The argument for keeping it was [the strongest version of the other side].
It was a real argument. Here is why it lost:

[Two or three sentences of actual reasoning.]

What it cost us: [the real downside, named].

[The question: where does this break for you?]
```

Why it works: steelmanning the other side before disagreeing is the rarest move in a
professional feed, and the "what it cost" line inoculates against the obvious objection.

---

## 3. The teardown

Best for: `authority`, `consulting`. Format: carousel or long text post.

```
[One named artifact - with permission, or anonymised.]
[What it gets right, in one sentence. Say this first and mean it.]

Three things I would change:

1. [Change] - because [mechanism, not preference]
2. [Change] - because [mechanism]
3. [Change] - because [mechanism]

The one I am least sure about: [the honest uncertainty].

[Question to the person who has done this differently.]
```

Why it works: specificity plus a stated uncertainty. The uncertainty is what invites the
comment worth having.

---

## 4. The field note

Best for: any pillar, and the format that keeps a cadence alive in a bad week. Format: text
post, ~500-900 characters.

```
[What you did this week, concretely.]

[The thing that surprised you.]

[What you will do differently next week because of it.]

[Optional: a question only someone doing the same work could answer.]
```

Why it works: it costs 15 minutes, it is impossible to fake, and it is the format that
compounds because you can always write one.

---

## 5. The transition post

Best for: `career-change`. Format: text post.

```
[The specific thing you did in the new field this month.]
[Not "I am excited to announce" - the thing itself.]

What I brought from [old field] that turned out to matter:
[One transferable capability, evidenced.]

What I had to learn from zero:
[One honest gap, named without apology.]

[Where you are heading, stated as a direction rather than a request.]

[A question for people already doing the thing.]
```

Why it works: it demonstrates the transition rather than announcing it. Announcements ask
for permission; evidence does not. See `linkedin-strategy/references/objective_to_pillars.md`
on why career-change posts should be aimed at the target field, not at current colleagues.

---

## Openers to delete on sight

"I'm excited to announce" · "I'm thrilled" · "I'm humbled" · "In today's fast-paced world" ·
"Quick thought:" · any first eight words that would fit any post about anything.

## Closers that are engagement bait, not questions

"Thoughts?" · "Agree?" · "Comment X below and I'll send you the guide" · "Like if you agree" ·
"Tag someone who needs this". `post_linter.py` treats these as blocking.

## scripts/format_picker.py (inlined — save as format_picker.py to run)

```python
#!/usr/bin/env python3
"""format_picker.py — pick the LinkedIn post format the material actually supports.

Format is usually chosen by fashion ("carousels are working right now") rather than
by what the person has to say. This scores the nine native formats against three
inputs you actually control — the goal, the raw material in hand, and the minutes
available — and returns a ranked shortlist with the constraint each format carries.

It refuses two common mistakes outright:
  - a poll with no real decision behind it (a reach trick with a two-week half-life
    and nothing to say afterwards)
  - video when you have said you will not appear on camera and have no footage

Exit codes:
  0  a format is recommended
  2  the top two are within one point — ask which, do not guess
  3  no format fits the declared material; go get material first

Stdlib only. No network. Deterministic.
"""

import argparse
import json
import sys

GOALS = ["reach", "authority", "leads", "recruiting", "community", "career-change"]
MATERIALS = ["story", "data", "opinion", "tutorial", "announcement",
             "transcript", "visual", "question", "curation"]

# fit[format][goal] and fit[format][material]: 0-3
FORMATS = {
    "text-post": {
        "label": "Plain text post",
        "goal": {"reach": 3, "authority": 3, "leads": 2, "recruiting": 2,
                 "community": 3, "career-change": 3},
        "material": {"story": 3, "data": 2, "opinion": 3, "tutorial": 2,
                     "announcement": 2, "transcript": 1, "visual": 0,
                     "question": 3, "curation": 1},
        "minutes": 25,
        "constraint": "One idea. If it needs two, it is two posts.",
    },
    "document-carousel": {
        "label": "Document post (PDF carousel)",
        "goal": {"reach": 3, "authority": 3, "leads": 2, "recruiting": 1,
                 "community": 2, "career-change": 2},
        "material": {"story": 1, "data": 3, "opinion": 1, "tutorial": 3,
                     "announcement": 0, "transcript": 1, "visual": 3,
                     "question": 0, "curation": 3},
        "minutes": 90,
        "constraint": "Every slide must survive alone — most readers swipe two and leave. "
                      "Upload a real PDF with selectable text, not exported images.",
    },
    "native-video": {
        "label": "Native video",
        "goal": {"reach": 3, "authority": 2, "leads": 2, "recruiting": 3,
                 "community": 2, "career-change": 2},
        "material": {"story": 3, "data": 1, "opinion": 2, "tutorial": 3,
                     "announcement": 2, "transcript": 3, "visual": 3,
                     "question": 1, "curation": 0},
        "minutes": 120,
        "constraint": "Captions are mandatory — most viewing is sound-off, and captions are "
                      "also the accessibility floor. Say the point in the first five seconds.",
    },
    "image-post": {
        "label": "Single image + text",
        "goal": {"reach": 2, "authority": 2, "leads": 1, "recruiting": 2,
                 "community": 2, "career-change": 2},
        "material": {"story": 2, "data": 3, "opinion": 1, "tutorial": 1,
                     "announcement": 3, "transcript": 0, "visual": 3,
                     "question": 1, "curation": 1},
        "minutes": 30,
        "constraint": "Write alt text. A chart with no alt text excludes readers and says nothing "
                      "to anyone who cannot load it.",
    },
    "poll": {
        "label": "Poll",
        "goal": {"reach": 2, "authority": 1, "leads": 1, "recruiting": 1,
                 "community": 3, "career-change": 1},
        "material": {"story": 0, "data": 1, "opinion": 1, "tutorial": 0,
                     "announcement": 0, "transcript": 0, "visual": 0,
                     "question": 3, "curation": 0},
        "minutes": 10,
        "constraint": "Only if you will publish what the answers changed. A poll you do not follow "
                      "up on is a reach trick, and readers have learned to spot it.",
    },
    "article": {
        "label": "Long-form article",
        "goal": {"reach": 1, "authority": 3, "leads": 2, "recruiting": 1,
                 "community": 1, "career-change": 2},
        "material": {"story": 2, "data": 3, "opinion": 3, "tutorial": 3,
                     "announcement": 0, "transcript": 2, "visual": 1,
                     "question": 0, "curation": 3},
        "minutes": 180,
        "constraint": "Articles reach far fewer people than posts. Write one when the artifact "
                      "matters more than this week's impressions — it is a durable link.",
    },
    "newsletter-issue": {
        "label": "Newsletter issue",
        "goal": {"reach": 2, "authority": 3, "leads": 3, "recruiting": 1,
                 "community": 3, "career-change": 1},
        "material": {"story": 2, "data": 3, "opinion": 3, "tutorial": 3,
                     "announcement": 1, "transcript": 2, "visual": 1,
                     "question": 0, "curation": 3},
        "minutes": 150,
        "constraint": "Subscribers are notified every issue. That is a standing promise about "
                      "cadence and topic — do not start one you cannot hold for six months.",
    },
    "comment-as-content": {
        "label": "Substantive comment on someone else's post",
        "goal": {"reach": 3, "authority": 3, "leads": 2, "recruiting": 2,
                 "community": 3, "career-change": 3},
        "material": {"story": 2, "data": 3, "opinion": 3, "tutorial": 1,
                     "announcement": 0, "transcript": 0, "visual": 0,
                     "question": 2, "curation": 1},
        "minutes": 10,
        "constraint": "It has to add something the original missed. Agreement is not a comment. "
                      "This is the fastest route to visibility from a standing start.",
    },
    "repost-with-take": {
        "label": "Repost with your own take",
        "goal": {"reach": 1, "authority": 2, "leads": 1, "recruiting": 1,
                 "community": 2, "career-change": 1},
        "material": {"story": 0, "data": 2, "opinion": 3, "tutorial": 0,
                     "announcement": 1, "transcript": 0, "visual": 1,
                     "question": 1, "curation": 3},
        "minutes": 15,
        "constraint": "Your take must be longer than 'this'. A bare repost spends your credibility "
                      "on someone else's idea and returns nothing.",
    },
}


def pick(goal: str, materials: list, minutes: int, on_camera: bool,
         has_real_decision: bool) -> dict:
    if goal not in GOALS:
        raise ValueError(f"goal must be one of {GOALS}")
    bad = [m for m in materials if m not in MATERIALS]
    if bad:
        raise ValueError(f"unknown material(s): {bad}; choose from {MATERIALS}")

    ranked, excluded = [], []
    for key, spec in FORMATS.items():
        if key == "native-video" and not on_camera and "transcript" not in materials \
                and "visual" not in materials:
            excluded.append({"format": key, "reason":
                             "You said no camera and supplied no footage or transcript."})
            continue
        if key == "poll" and not has_real_decision:
            excluded.append({"format": key, "reason":
                             "No real decision behind it. A poll without a follow-up post is a "
                             "reach trick; declare --has-decision if you will publish what "
                             "the answers changed."})
            continue
        if spec["minutes"] > minutes:
            excluded.append({"format": key, "reason":
                             f"Needs about {spec['minutes']} min; you have {minutes}."})
            continue
        mat_scores = [spec["material"][m] for m in materials] or [0]
        score = spec["goal"][goal] * 2 + max(mat_scores) + (sum(mat_scores) / len(mat_scores))
        ranked.append({
            "format": key, "label": spec["label"], "score": round(score, 2),
            "goal_fit": spec["goal"][goal],
            "best_material_fit": max(mat_scores),
            "effort_minutes": spec["minutes"],
            "constraint": spec["constraint"],
        })

    ranked.sort(key=lambda r: (-r["score"], r["effort_minutes"]))
    if not ranked:
        return {"decision": "NO_FIT", "exit_code": 3, "ranked": [], "excluded": excluded,
                "instruction": "Nothing fits. Either the time budget is too small or the material "
                               "does not exist yet. Go get the material — the format is the easy part."}
    if len(ranked) > 1 and ranked[0]["score"] - ranked[1]["score"] < 1.0:
        return {"decision": "ASK", "exit_code": 2, "ranked": ranked[:3], "excluded": excluded,
                "instruction": f"'{ranked[0]['label']}' and '{ranked[1]['label']}' score within a "
                               "point. Ask which the person would actually enjoy making — the one "
                               "they will repeat beats the one that scores higher once."}
    return {"decision": "RECOMMEND", "exit_code": 0, "recommended": ranked[0],
            "runners_up": ranked[1:3], "ranked": ranked, "excluded": excluded}


def render_human(r: dict) -> str:
    lines = [f"Format decision: {r['decision']}", "=" * 52]
    if r["decision"] == "RECOMMEND":
        rec = r["recommended"]
        lines += [f"→ {rec['label']}  (score {rec['score']}, ~{rec['effort_minutes']} min)",
                  f"  constraint: {rec['constraint']}", ""]
        if r["runners_up"]:
            lines.append("Runners-up:")
            for u in r["runners_up"]:
                lines.append(f"  - {u['label']} ({u['score']}) — {u['constraint']}")
    else:
        lines.append(r["instruction"])
        for u in r.get("ranked", []):
            lines.append(f"  - {u['label']} ({u['score']}) — {u['constraint']}")
    if r.get("excluded"):
        lines.append("\nRuled out:")
        for e in r["excluded"]:
            lines.append(f"  - {e['format']}: {e['reason']}")
    return "\n".join(lines)


def main() -> int:
    ap = argparse.ArgumentParser(
        description="Rank LinkedIn post formats against goal, material, and time "
                    "(recommend=0 / ask=2 / no-fit=3).")
    ap.add_argument("--goal", choices=GOALS, help="What this post is for.")
    ap.add_argument("--material", action="append", default=[], choices=MATERIALS,
                    help="What you actually have. Repeatable.")
    ap.add_argument("--minutes", type=int, default=45,
                    help="Minutes you will realistically spend (default 45).")
    ap.add_argument("--on-camera", action="store_true",
                    help="You are willing to appear on camera.")
    ap.add_argument("--has-decision", action="store_true",
                    help="A poll would settle a real decision you will report back on.")
    ap.add_argument("--output", choices=["json", "human"], default="json")
    ap.add_argument("--sample", action="store_true", help="Run a built-in example.")
    args = ap.parse_args()

    if args.sample:
        goal, materials, minutes = "authority", ["data", "tutorial"], 120
        on_camera, decision = False, False
    else:
        if not args.goal or not args.material:
            ap.error("--goal and at least one --material are required (or use --sample)")
        goal, materials, minutes = args.goal, args.material, args.minutes
        on_camera, decision = args.on_camera, args.has_decision

    try:
        result = pick(goal, materials, minutes, on_camera, decision)
    except ValueError as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        return 4
    result["inputs"] = {"goal": goal, "materials": materials, "minutes": minutes,
                        "on_camera": on_camera, "has_real_decision": decision}
    print(json.dumps(result, indent=2) if args.output == "json" else render_human(result))
    return result["exit_code"]


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/post_linter.py (inlined — save as post_linter.py to run)

```python
#!/usr/bin/env python3
"""post_linter.py — lint a LinkedIn post before it goes out. Score 0-100.

Checks the things that measurably cost reach or credibility, in four families:

  MECHANICS     length caps, the mobile fold, hashtag count, link placement
  HOOK          does the visible first line survive truncation and earn the click
  INTEGRITY     engagement bait, unverifiable superlatives, machine-written tells
  ACCESSIBILITY Unicode pseudo-bold, emoji load, ALL-CAPS, wall-of-text density

Blocking findings are the ones with named consequences: a post over the 3,000
character cap will not publish; Unicode pseudo-bold is read aloud by screen
readers as "mathematical bold small a"; engagement bait is named in LinkedIn's
Professional Community Policies as demoted content.

Evidence note: the 3,000-character cap and ~140-character mobile fold are
third-party-documented and stable. The reach cost of an in-body external link
(~19% lower median reach in a 1.3M-post third-party study) is a third-party
finding, not a LinkedIn statement — it is flagged as a warning, not a block,
and the reference doc carries the confidence level.

Exit codes:
  0  SHIP    (>= 75 and no blocking findings)
  2  REVISE  (50-74, or any blocking finding)
  3  REWRITE (< 50)

Stdlib only. No network. Deterministic.
"""

import argparse
import json
import re
import sys

HARD_LIMIT = 3000
FOLD_MOBILE = 140        # characters before "…see more" on mobile
FOLD_DESKTOP = 210
BAND_LOW, BAND_HIGH = 1300, 2500   # highest observed median engagement band

BAIT_PATTERNS = [
    (r"\bcomment ['\"][\w ]{1,24}['\"]\s*(below|and i'?ll|to get|for the|if you)\b",
     "comment-for-lead-magnet"),
    (r"\bcomment ['\"]?\w{1,14}['\"]? below\b", "comment-keyword"),
    (r"\band i'?ll (dm|send) (you )?(the|it|a|my)\b", "dm-for-engagement"),
    (r"\b(like|repost|share) (this )?if you\b", "like-if"),
    (r"\btag (someone|a friend|3 people|three people)\b", "tag-someone"),
    (r"\bwho else (agrees|thinks|feels)\b", "agreement-farming"),
    (r"\bagree\?\s*$", "agree-closer"),
    (r"\brepost (this )?(to|so|if)\b", "repost-plea"),
]

# Phrases that read as machine-written to anyone who reads LinkedIn daily.
SLOP_PATTERNS = [
    (r"\bin today'?s (fast[- ]paced|ever[- ]changing|digital|competitive) (world|landscape|era)\b",
     "in-todays-world opener"),
    (r"\bdelve into\b", "delve"),
    (r"\bit'?s not (just )?about \w+[.,] it'?s about\b", "not-x-its-y"),
    (r"\blet that sink in\b", "let-that-sink-in"),
    (r"\bgame[- ]chang(er|ing)\b", "game-changer"),
    (r"\bunlock (the|your) (power|potential|secret)\b", "unlock-the-potential"),
    (r"\bin the ever[- ]evolving\b", "ever-evolving"),
    (r"\bhere'?s the (thing|kicker|secret)\b(?=[\s\S]{0,400}\bhere'?s the)", "repeated here's-the"),
    (r"\bthe results? (speak for themsel|were nothing short of)\w*", "results-speak"),
    (r"\b(revolutioniz|supercharg|turbocharg)\w+", "hype-verb"),
    (r"\bas an? (ai|language model)\b", "assistant-artifact"),
    (r"\bcertainly[!,]", "assistant-artifact"),
]

SUPERLATIVES = [
    "the best", "the only", "guaranteed", "never fails", "always works",
    "100% of", "everyone knows", "no one is talking about", "nobody talks about",
    "the #1", "world-class", "unprecedented", "revolutionary",
]

GENERIC_OPENERS = [
    "i'm excited to announce", "i am excited to announce", "i'm thrilled",
    "i am thrilled", "i'm humbled", "i am humbled", "excited to share",
    "happy to share", "proud to announce", "quick thought", "just a thought",
]

URL_RE = re.compile(r"https?://[^\s)]+|\bwww\.[^\s)]+")
HASHTAG_RE = re.compile(r"(?<!\w)#[A-Za-z][A-Za-z0-9_]{1,49}")
EMOJI_RE = re.compile("[\U0001F300-\U0001FAFF☀-➿️⬀-⯿]")
# Mathematical Alphanumeric Symbols + enclosed alphanumerics: the "bold text
# generators" people paste into LinkedIn. Screen readers do not render these.
PSEUDO_BOLD_RE = re.compile("[\U0001D400-\U0001D7FF\U0001F130-\U0001F189Ａ-ｚ]")

SAMPLE_POST = """Our onboarding took 6 weeks. We got it to 4 days without hiring anyone.

The bottleneck was not the product. It was that three different teams each owned
one step and none of them owned the handoff.

What we changed:

1. One named owner for the whole path, not per step. Every stall now has someone
   whose week it ruins.
2. We deleted the "kickoff call" and replaced it with a 4-question form. 80% of
   accounts never needed the call.
3. We stopped treating the CRM stage as the source of truth and started measuring
   the customer's first real use.

The part I got wrong: I assumed the delay was engineering capacity. It was
handoffs. We spent five weeks building automation for the wrong step before
anyone measured where the time actually went.

If you are staring at a slow onboarding number, measure the wait between steps
before you optimise any single step. That is where ours was hiding.

What did the handoff cost you the last time you measured it?
"""


def _visible(text: str, n: int) -> str:
    return text[:n]


def lint(text: str, has_image: bool = False) -> dict:
    raw = text.rstrip("\n")
    low = raw.lower()
    findings = []
    n = len(raw)

    def add(sev, family, msg, fix):
        findings.append({"severity": sev, "family": family, "finding": msg, "fix": fix})

    # ---------------- MECHANICS ------------------------------------------
    if n > HARD_LIMIT:
        add("blocking", "mechanics",
            f"{n} characters — {n - HARD_LIMIT} over the {HARD_LIMIT} cap. LinkedIn will not publish it.",
            "Cut to one idea. The section you are most attached to is usually the one to lose.")
    elif n < 400:
        add("warning", "mechanics",
            f"{n} characters. Short posts can work, but under ~400 there is rarely room for a claim "
            "and the evidence for it.",
            "Either add the specific example, or accept it as a comment rather than a post.")
    elif not (BAND_LOW <= n <= BAND_HIGH):
        add("info", "mechanics",
            f"{n} characters — outside the {BAND_LOW}-{BAND_HIGH} band where third-party studies "
            "report the highest median engagement.",
            "Not a defect. Worth knowing if reach is the goal for this specific post.")

    urls = URL_RE.findall(raw)
    if urls:
        add("warning", "mechanics",
            f"{len(urls)} external link(s) in the post body. A 1.3M-post third-party study reports "
            "~19% lower median reach for a body link (LinkedIn has never confirmed a penalty).",
            "Put the link in the first comment and say so in the post: 'link in the comments'. "
            "Keep it in the body only when the click IS the goal and you accept the reach cost.")

    tags = HASHTAG_RE.findall(raw)
    if len(tags) > 3:
        add("warning", "mechanics",
            f"{len(tags)} hashtags. Past three they stop being topic signals and start reading as "
            "reach-chasing.",
            "Keep the two or three that describe what the post is actually about.")

    # ---------------- HOOK ------------------------------------------------
    hook = _visible(raw, FOLD_MOBILE).strip()
    first_line = raw.split("\n", 1)[0].strip()
    if len(raw) > FOLD_MOBILE:
        boundary = max(hook.rfind("."), hook.rfind("?"), hook.rfind("!"), hook.rfind("\n"))
        if boundary < FOLD_MOBILE - 90:
            add("major", "hook",
                f"Nothing completes inside the first {FOLD_MOBILE} characters — the mobile fold. "
                "The reader's decision to expand is made on a fragment.",
                f"End a sentence before character {FOLD_MOBILE}. Desktop folds around "
                f"{FOLD_DESKTOP}, so mobile is the binding constraint.")
    gen = [g for g in GENERIC_OPENERS if low.startswith(g) or low[:60].find(g) >= 0]
    if gen:
        add("major", "hook",
            f"Opens with a stock phrase: '{gen[0]}'. It is the most-scrolled-past construction on "
            "the platform.",
            "Open on the specific thing: the number, the mistake, or the sentence someone said to you.")
    if not re.search(r"\d", hook) and "?" not in hook and len(first_line.split()) > 3:
        add("info", "hook",
            "The visible hook has no number and asks nothing. It can still work, but it is doing "
            "it on voice alone.",
            "A concrete number or a real question in the first line is the cheapest specificity available.")

    # ---------------- INTEGRITY -------------------------------------------
    bait = sorted({label for pat, label in BAIT_PATTERNS if re.search(pat, low, re.I)})
    if bait:
        add("blocking", "integrity",
            f"Engagement bait: {', '.join(bait)}. LinkedIn's Professional Community Policies name "
            "bait as content it demotes, and readers recognise it.",
            "Ask the question the post actually earned, or offer the resource with no toll gate.")
    slop = [label for pat, label in SLOP_PATTERNS if re.search(pat, low, re.I)]
    if slop:
        add("major", "integrity",
            f"Machine-written tells: {', '.join(sorted(set(slop)))}.",
            "Rewrite those lines the way you would say them out loud. If a phrase could sit in "
            "anyone's post about anything, it is not carrying meaning.")
    sup = [s for s in SUPERLATIVES if s in low]
    if sup:
        add("warning", "integrity",
            f"Unverifiable superlatives: {', '.join(sup)}.",
            "Replace with the bounded version: what you measured, over what period, in what context.")
    # Rule-of-three cadence: three consecutive short sentence fragments in a row.
    if len(re.findall(r"(?m)^[^\n]{1,45}\.\s*$", raw)) >= 6:
        add("info", "integrity",
            "Many short standalone one-line sentences ('broetry' cadence). It reads as formatted "
            "for the algorithm rather than for a reader.",
            "Keep the line breaks that separate ideas; join the ones that only separate clauses.")

    # ---------------- ACCESSIBILITY ---------------------------------------
    pseudo = PSEUDO_BOLD_RE.findall(raw)
    if pseudo:
        add("blocking", "accessibility",
            f"{len(pseudo)} Unicode pseudo-bold/italic characters. Screen readers announce these "
            "character by character as mathematical symbols, and LinkedIn search does not index "
            "them as words.",
            "Use plain text. Emphasis comes from line breaks and word order, not from a font hack.")
    emoji = EMOJI_RE.findall(raw)
    if len(emoji) > 8:
        add("warning", "accessibility",
            f"{len(emoji)} emoji. Each one is read aloud by name; past a handful the post becomes "
            "tiring to hear.",
            "Keep the ones doing structural work (list markers), cut decorative ones.")
    caps_lines = [ln for ln in raw.split("\n") if len(ln) > 25 and ln.isupper()]
    if caps_lines:
        add("warning", "accessibility",
            f"{len(caps_lines)} ALL-CAPS line(s). Some screen readers spell these out letter by letter.",
            "Sentence case. Put the emphasis in the words.")
    paragraphs = [p for p in re.split(r"\n\s*\n", raw) if p.strip()]
    longest = max((len(p) for p in paragraphs), default=0)
    if longest > 600:
        add("warning", "accessibility",
            f"Longest paragraph is {longest} characters. On a phone that is a wall.",
            "Break at the idea boundaries. Three to four lines per block is readable.")
    if has_image:
        add("info", "accessibility",
            "Image attached: LinkedIn supports alt text on images and does not add it for you.",
            "Write alt text describing what the image shows, not 'chart'. One sentence is enough.")

    # ---------------- CTA --------------------------------------------------
    tail = raw[-300:].lower()
    if "?" not in tail and not re.search(r"\b(tell me|curious|what would you|how do you|"
                                         r"what did|would love to hear|message me|reply)\b", tail):
        add("info", "cta",
            "The post ends without a question or a next step. Comments are the engagement signal "
            "that matters most; nothing here invites one.",
            "One genuine question you would actually want answered. Not 'thoughts?'.")

    # ---------------- score -------------------------------------------------
    weights = {"blocking": 22, "major": 11, "warning": 6, "info": 2}
    score = max(0, 100 - sum(weights[f["severity"]] for f in findings))
    blocking = any(f["severity"] == "blocking" for f in findings)
    if blocking:
        verdict, code = "REVISE", 2
        score = min(score, 60)
    elif score >= 75:
        verdict, code = "SHIP", 0
    elif score >= 50:
        verdict, code = "REVISE", 2
    else:
        verdict, code = "REWRITE", 3

    order = {"blocking": 0, "major": 1, "warning": 2, "info": 3}
    return {
        "score": score,
        "verdict": verdict,
        "exit_code": code,
        "stats": {
            "chars": n, "limit": HARD_LIMIT,
            "optimal_band": [BAND_LOW, BAND_HIGH],
            "hashtags": len(tags), "links_in_body": len(urls),
            "emoji": len(emoji), "paragraphs": len(paragraphs),
            "visible_before_see_more_mobile": hook,
        },
        "findings": sorted(findings, key=lambda f: order[f["severity"]]),
        "counts": {sev: sum(1 for f in findings if f["severity"] == sev)
                   for sev in ("blocking", "major", "warning", "info")},
        "note": ("Character caps and fold positions are third-party-documented and stable. Reach "
                 "effects (link penalty, length band) come from third-party studies of public "
                 "posts, not from LinkedIn — see references/hook_and_fold_mechanics.md for the "
                 "per-claim confidence levels."),
    }


def render_human(r: dict) -> str:
    s = r["stats"]
    lines = [f"Post lint: {r['score']}/100 — {r['verdict']}", "=" * 56,
             f"{s['chars']}/{s['limit']} chars  ·  {s['hashtags']} hashtags  ·  "
             f"{s['links_in_body']} body links  ·  {s['emoji']} emoji  ·  {s['paragraphs']} blocks",
             "", "VISIBLE BEFORE \"…see more\" (mobile):",
             f"  {s['visible_before_see_more_mobile']}", ""]
    if r["findings"]:
        lines.append("Findings:")
        for f in r["findings"]:
            lines.append(f"  [{f['severity'].upper():<8}] {f['family']}: {f['finding']}")
            lines.append(f"             fix → {f['fix']}")
    else:
        lines.append("No findings. Ship it.")
    lines += ["", r["note"]]
    return "\n".join(lines)


def _read_input(path: str) -> str:
    """Read --input, turning an unreadable path into a usage error, not a traceback.

    Every script in this plugin caught a JSON decode error but let OSError escape, so
    a mistyped path exited 1 with a FileNotFoundError stack instead of a typed code.
    """
    if path == "-":
        return sys.stdin.read()
    try:
        with open(path, encoding="utf-8") as handle:
            return handle.read()
    except (OSError, UnicodeDecodeError) as err:
        # UnicodeDecodeError is a ValueError subclass, not an OSError, so a file that
        # exists but is not valid UTF-8 escaped the OSError catch as a traceback -
        # the same failure mode this helper exists to prevent for a bad path.
        print(f"cannot read --input {path}: {err}", file=sys.stderr)
        raise SystemExit(2)


def main() -> int:
    ap = argparse.ArgumentParser(
        description="Lint a LinkedIn post 0-100 (SHIP=0 / REVISE=2 / REWRITE=3).")
    src = ap.add_mutually_exclusive_group()
    src.add_argument("--text", help="The post body.")
    src.add_argument("--input", help="Read the post from a file ('-' for stdin).")
    ap.add_argument("--has-image", action="store_true",
                    help="The post carries an image or document (adds the alt-text check).")
    ap.add_argument("--output", choices=["json", "human"], default="json")
    ap.add_argument("--sample", action="store_true", help="Lint a built-in sample post.")
    args = ap.parse_args()

    if args.sample:
        text = SAMPLE_POST
    elif args.text:
        text = args.text
    elif args.input:
        text = _read_input(args.input)
    else:
        ap.error("one of --text, --input, or --sample is required")

    result = lint(text, has_image=args.has_image)
    print(json.dumps(result, indent=2) if args.output == "json" else render_human(result))
    return result["exit_code"]


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/repurpose_splitter.py (inlined — save as repurpose_splitter.py to run)

```python
#!/usr/bin/env python3
"""repurpose_splitter.py — split long source material into standalone LinkedIn units.

Feed it an article, a talk transcript, a README, or your own notes. It cuts the
source into candidate post units, scores each on whether it can stand alone in a
feed, suggests a format, and refuses the ones that only make sense in context.

The part that matters is the reuse ledger. Repurposing fails in one specific way:
the same idea goes out three times over eight months and the audience notices
before the author does. `--ledger` keeps a content hash of every unit already
posted, so a unit that has run is skipped by default and shown with its date when
you ask for it.

The tool never writes the post. It hands you a unit, the reason it can stand
alone, and the gap you have to fill — which is always the same gap: the sentence
only you can write about what this cost you or taught you.

Exit codes:
  0  usable units found
  2  units found but all are weak (fix the flagged gaps before drafting)
  3  nothing in the source can stand alone — this is one post, not a series

Stdlib only. No network. Deterministic.
"""

import argparse
import hashlib
import json
import os
import re
import sys

MIN_UNIT, MAX_UNIT = 240, 2400
DANGLING_START = re.compile(
    r"^(this|these|those|that|it|they|he|she|such|as (mentioned|noted|we saw|discussed)|"
    r"the former|the latter|therefore|thus|however|but|and|so|which|meanwhile|"
    r"in conclusion|finally|next,)\b", re.I)

EVIDENCE_RE = re.compile(
    r"\d+\s*(%|x\b|×|ms\b|s\b|min\b|hours?|days?|weeks?|months?|years?)|"
    r"[$€£]\s?\d|\b\d{1,3}(,\d{3})+\b|\bversion \d|\b\d+\s*(users|customers|teams|"
    r"engineers|requests|rows|queries|tests)\b", re.I)

STORY_RE = re.compile(r"\b(i |we |my |our |the day|last (year|month|week)|when i|when we|"
                      r"turned out|i thought|we assumed|the mistake)\b", re.I)
STEP_RE = re.compile(r"(?m)^\s*(\d+[.)]|[-*•]|step \d)", re.I)
OPINION_RE = re.compile(r"\b(should|shouldn'?t|wrong|overrated|underrated|myth|"
                        r"stop |disagree|the real reason|nobody|most people)\b", re.I)

SAMPLE_SOURCE = """## Why our onboarding took six weeks

We measured it for the first time in March. Median time from contract signed to
first real use was 41 days. Nobody in the company believed the number, which is
usually the sign that it is right.

The instinct was to blame engineering capacity. We had a backlog of integration
work and it was easy to point at.

## The measurement that changed our mind

We instrumented each handoff instead of each step. Work-in-progress time was 6
days. Wait time between owners was 35 days. The work was not slow. The queue was.

That ratio — 6 to 35 — is the only number from this whole project I still quote.

## What we changed

1. One named owner for the whole path rather than one per stage.
2. Deleted the kickoff call, replaced it with a four-question form. 80% of
   accounts never needed the call at all.
3. Stopped treating the CRM stage as truth and started measuring first real use.

Median went to 4 days over the next quarter.

## What I got wrong

I spent five weeks building automation for the intake step before anyone measured
where the time went. The automation worked. It saved about four hours across the
whole quarter, against 35 days of queue time sitting untouched two steps later.
"""


def split_units(text: str) -> list:
    """Heading-aware split, falling back to paragraph accumulation."""
    heading_blocks = re.split(r"(?m)^#{1,6}\s+", text)
    if len(heading_blocks) > 2:
        units = []
        for block in heading_blocks[1:]:
            line, _, rest = block.partition("\n")
            body = rest.strip()
            if body:
                units.append({"title": line.strip(), "text": body})
        if units:
            return units

    units, buf = [], []
    for para in [p.strip() for p in re.split(r"\n\s*\n", text) if p.strip()]:
        buf.append(para)
        joined = "\n\n".join(buf)
        if len(joined) >= MIN_UNIT:
            units.append({"title": "", "text": joined})
            buf = []
    if buf:
        joined = "\n\n".join(buf)
        if units and len(joined) < MIN_UNIT:
            units[-1]["text"] += "\n\n" + joined
        else:
            units.append({"title": "", "text": joined})
    return units


def suggest_format(unit_text: str) -> str:
    if STEP_RE.search(unit_text) and len(EVIDENCE_RE.findall(unit_text)) >= 2:
        return "document-carousel"
    if STORY_RE.search(unit_text):
        return "text-post"
    if OPINION_RE.search(unit_text):
        return "text-post"
    if EVIDENCE_RE.search(unit_text):
        return "image-post"
    return "text-post"


def score_unit(unit: dict) -> dict:
    text = unit["text"].strip()
    first = text.split("\n", 1)[0].strip()
    gaps, score = [], 0

    if MIN_UNIT <= len(text) <= MAX_UNIT:
        score += 25
    elif len(text) < MIN_UNIT:
        gaps.append({"gap": "too-thin",
                     "detail": f"{len(text)} chars — not enough to make a claim and back it.",
                     "fix": "Merge with the neighbouring section or drop it."})
    else:
        score += 10
        gaps.append({"gap": "too-long",
                     "detail": f"{len(text)} chars — over the {MAX_UNIT}-char working ceiling.",
                     "fix": "Split again at the strongest internal boundary; two posts beat one crammed one."})

    if DANGLING_START.match(first):
        gaps.append({"gap": "dangling-reference",
                     "detail": f"Opens with '{first.split()[0]}' — it refers to something the "
                               "reader never saw.",
                     "fix": "Rewrite the first sentence to name the thing outright."})
    else:
        score += 25

    ev = EVIDENCE_RE.findall(text)
    if ev:
        score += 25
    else:
        gaps.append({"gap": "no-evidence",
                     "detail": "No number, duration, or measurable detail.",
                     "fix": "Either add the real figure from the source, or route this to an "
                            "opinion post where the argument does the work."})

    sentences = [s for s in re.split(r"[.!?](?:\s|$)", text) if len(s.strip()) > 15]
    if len(sentences) >= 3:
        score += 25
    else:
        gaps.append({"gap": "fragment",
                     "detail": f"{len(sentences)} substantive sentence(s) — reads as a note, "
                               "not a post.",
                     "fix": "Expand or merge."})

    return {
        "title": unit["title"],
        "chars": len(text),
        "standalone_score": score,
        "suggested_format": suggest_format(text),
        "hook_candidate": first[:140],
        "gaps": gaps,
        "text": text,
        "author_gap": ("Every unit here is source material, not a post. Add the first-person "
                       "sentence only you can write: what it cost, what you assumed, or what "
                       "you would do differently."),
    }


def unit_hash(text: str) -> str:
    normalized = re.sub(r"\s+", " ", text.strip().lower())
    return hashlib.sha256(normalized.encode("utf-8")).hexdigest()[:16]


def load_ledger(path: str) -> dict:
    if path and os.path.isfile(path):
        try:
            with open(path, encoding="utf-8") as fh:
                return json.load(fh)
        except (json.JSONDecodeError, OSError):
            return {}
    return {}


def _read_input(path: str) -> str:
    """Read --input, turning an unreadable path into a usage error, not a traceback.

    Every script in this plugin caught a JSON decode error but let OSError escape, so
    a mistyped path exited 1 with a FileNotFoundError stack instead of a typed code.
    """
    if path == "-":
        return sys.stdin.read()
    try:
        with open(path, encoding="utf-8") as handle:
            return handle.read()
    except (OSError, UnicodeDecodeError) as err:
        # UnicodeDecodeError is a ValueError subclass, not an OSError, so a file that
        # exists but is not valid UTF-8 escaped the OSError catch as a traceback -
        # the same failure mode this helper exists to prevent for a bad path.
        print(f"cannot read --input {path}: {err}", file=sys.stderr)
        raise SystemExit(2)


def main() -> int:
    ap = argparse.ArgumentParser(
        description="Split long source material into standalone LinkedIn units "
                    "(usable=0 / all-weak=2 / not-splittable=3).")
    src = ap.add_mutually_exclusive_group()
    src.add_argument("--input", help="Source file to split ('-' for stdin).")
    ap.add_argument("--ledger", help="JSON file tracking units already posted "
                                     "(created on --record if absent).")
    ap.add_argument("--record", action="append", default=[],
                    help="Mark a unit index as posted in the ledger. Repeatable.")
    ap.add_argument("--posted-on", default="",
                    help="Date string stored with --record entries (e.g. 2026-08-25).")
    ap.add_argument("--show-used", action="store_true",
                    help="Include units already in the ledger instead of skipping them.")
    ap.add_argument("--output", choices=["json", "human"], default="json")
    ap.add_argument("--sample", action="store_true", help="Split a built-in sample article.")
    args = ap.parse_args()

    if args.sample:
        text = SAMPLE_SOURCE
    elif args.input:
        text = _read_input(args.input)
    else:
        ap.error("--input or --sample is required")

    ledger = load_ledger(args.ledger) if args.ledger else {}
    raw_units = split_units(text)
    scored = []
    for idx, u in enumerate(raw_units):
        s = score_unit(u)
        s["index"] = idx
        s["hash"] = unit_hash(s["text"])
        prev = ledger.get(s["hash"])
        s["already_posted"] = bool(prev)
        s["posted_on"] = prev.get("posted_on") if isinstance(prev, dict) else prev
        scored.append(s)

    if args.record:
        if not args.ledger:
            print("ERROR: --record requires --ledger", file=sys.stderr)
            return 4
        try:
            wanted = {int(i) for i in args.record}
        except ValueError:
            print("ERROR: --record takes unit indexes (integers)", file=sys.stderr)
            return 4
        for s in scored:
            if s["index"] in wanted:
                ledger[s["hash"]] = {"title": s["title"] or s["hook_candidate"][:60],
                                     "posted_on": args.posted_on or "unspecified"}
        with open(args.ledger, "w", encoding="utf-8") as fh:
            json.dump(ledger, fh, indent=2)

    visible = scored if args.show_used else [s for s in scored if not s["already_posted"]]
    # A unit with a structural gap is not usable however well it scores elsewhere:
    # a dangling opener or a fragment fails in the feed regardless of its evidence.
    disqualifying = {"too-thin", "dangling-reference", "fragment"}
    usable = [s for s in visible
              if s["standalone_score"] >= 75
              and not any(g["gap"] in disqualifying for g in s["gaps"])]
    skipped = len(scored) - len(visible)

    if not scored or (len(scored) == 1 and scored[0]["standalone_score"] < 75):
        decision, code = "NOT_SPLITTABLE", 3
    elif usable:
        decision, code = "USABLE", 0
    else:
        decision, code = "ALL_WEAK", 2

    result = {
        "decision": decision,
        "exit_code": code,
        "units_found": len(scored),
        "units_skipped_as_already_posted": skipped,
        "usable_units": len(usable),
        "units": sorted(visible, key=lambda s: -s["standalone_score"]),
        "ledger_path": args.ledger,
        "rule": ("A unit is source material, not a post. The tool never fabricates the "
                 "first-person line — that is the author's job and it is the only part "
                 "of a repurposed post that is actually new."),
    }

    if args.output == "json":
        print(json.dumps(result, indent=2))
    else:
        print(f"Repurpose: {decision} — {len(scored)} unit(s), {len(usable)} usable"
              + (f", {skipped} skipped as already posted" if skipped else ""))
        print("=" * 64)
        for s in result["units"]:
            flag = "  [ALREADY POSTED %s]" % s["posted_on"] if s["already_posted"] else ""
            print(f"\n#{s['index']}  score {s['standalone_score']}/100  "
                  f"{s['chars']} chars  → {s['suggested_format']}{flag}")
            if s["title"]:
                print(f"   title: {s['title']}")
            print(f"   hook : {s['hook_candidate']}")
            for g in s["gaps"]:
                print(f"   gap  : [{g['gap']}] {g['detail']}")
                print(f"          fix → {g['fix']}")
        print(f"\n{result['rule']}")
    return code


if __name__ == "__main__":
    sys.exit(main())
```
