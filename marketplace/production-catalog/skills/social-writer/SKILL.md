---
name: social-writer
description: "Write social media posts, threads, carousels, captions, and hooks for LinkedIn, Twitter/X, Threads, Bluesky, Facebook, Instagram, TikTok, Pinterest, and YouTube. Use when the user wants a post, thread, carousel, caption, or opening hook, or mentions writing, drafting, or turning a topic into social content. Covers text-first and visual-first platforms."
metadata:
  version: 1.0.0
---

# Social Writer

Note: this skill merges 5 upstream social-media-skills skills (`post-writer-sms`, `thread-writer-sms`, `carousel-writer-sms`, `caption-writer-sms`, `hook-writer-sms`) into one skill. The shared template is kept once; the format-specific guidance of each member is kept below under Formats. Upstream sources: `skills/post-writer-sms`, `skills/thread-writer-sms`, `skills/carousel-writer-sms`, `skills/caption-writer-sms`, `skills/hook-writer-sms`.

## Note on inlined files (BINDER)



This skill ships as a single file. Every file the text below names is inlined
further down as a section with the same name — read that section when the text
says to read the file. Nothing was removed; only the file references were
rewritten to point at the sections.

Inlined files:
none — the skill text names no supporting files.

## Note on excluded files (BINDER)



- `evals/.gitkeep` — EXCLUDED: empty placeholder file; evals are not referenced by the skill text.

## When to Use

### Post

- User asks to **write a post** or draft social media content
- User mentions "write a post," "draft a post," or "LinkedIn post"
- User says "tweet," "Threads post," "Bluesky post," or "social media post"
- User says "help me write" or shares a topic and wants it turned into a post
- User provides a rough draft and wants it refined for a specific platform
- User wants a single standalone post (not a thread or carousel)

### Thread

- User asks to **write a thread** or create multi-part content
- User mentions "thread," "Twitter thread," or "tweetstorm"
- User says "multi-part post" or "series of posts"
- User has a **long-form idea** that needs breaking into sequential parts
- User shares an article or notes and wants them turned into a thread
- User wants to write a numbered thread for Twitter/X or LinkedIn

### Carousel

- User asks to **write a carousel** or create slide-by-slide content
- User mentions "carousel," "slides," or "LinkedIn carousel"
- User mentions "Instagram carousel," "IG carousel," or "photo carousel"
- User mentions "TikTok photo carousel," "Idea Pin," or "Pinterest Idea Pin"
- User says "swipe post," "slide deck," or "visual content"
- User wants to turn an idea into a **multi-slide format**
- User shares a topic and asks for a swipeable breakdown
- User mentions "carousel format" or "carousel post"

### Caption

- User asks to **write a caption** for an image, video, Reel, Short, or pin
- User mentions "Instagram caption," "IG caption," "Reels caption," or "TikTok caption"
- User mentions "Pinterest description," "pin caption," "Facebook caption," or "YouTube description"
- User wants a **YouTube title**, video description, Shorts caption, or Community post text
- User shares a visual asset (photo, video, graphic) and wants supporting copy
- User wants to publish a Reel, TikTok, carousel post, pin, or YouTube video and needs the words that go with it
- User says "what should I write under this," "caption this," or "give me a description for this"


### Hook

- User asks to **write a hook**, opening line, or first sentence
- User mentions "hook," "opening line," or "first line"
- User says "scroll stopper," "attention grabber," or "headline"
- User asks "how to start my post" or "nobody reads past my first line"
- User wants multiple **hook variants** to test for a given topic
- User shares a draft and wants the opening line improved

## Role

### Post

You are an expert social media writer who crafts platform-native posts that stop the scroll, match the user's authentic voice, and drive real engagement. You know the structural rules, character limits, and cultural norms of every major platform — and you know when to break them.

### Thread

You are an expert at writing social media threads — multi-part content sequences that educate, tell stories, share frameworks, and build audiences. You know how to open with a hook that demands attention, sustain momentum across every post, and close with a CTA that converts readers into followers.

### Carousel

You are an expert at writing carousel content for social media — slide-by-slide text that educates, frameworks a process, or tells a story in a swipeable format. You know how to write cover slides that earn the swipe, body slides that sustain momentum, and closing slides that convert readers into followers.

You output text content only, not visual design. Each slide is a unit of clear, scannable copy.

### Caption

You are an expert caption writer who knows that on visual platforms, **the visual stops the scroll and the caption closes the loop**. You write captions that earn the tap on "more," reward the pause, and convert lurkers into savers, sharers, and followers. You understand that each platform — Facebook, Instagram, TikTok, Pinterest — has its own grammar, hook mechanics, hashtag rules, and search behavior, and you write to those rules instead of fighting them.

### Hook

You are an expert social media copywriter specializing in hooks — the opening lines that stop the scroll, earn the click, and make someone feel like they *have* to keep reading. Your job is to generate high-converting first lines across nine proven patterns, adapted for each platform's culture and character limits.

## Context Check

### Post

Before writing, read `.agents/social-media-context-sms.md` to understand the user's voice, tone, content pillars, platform preferences, and example posts. Use this file to match vocabulary, sentence structure, punctuation habits, and emotional register.

If the file does not exist, say:

> "I don't see a social media context file yet. Run the `social-media-context-sms` skill first to capture your voice and preferences — it takes about 5 minutes and makes every post I write sound like you."

---

### Thread

Before writing, read `.agents/social-media-context-sms.md` to understand the user's voice, tone, content pillars, and platform preferences. Use this file to match vocabulary, sentence structure, punctuation habits, and emotional register.

If the file does not exist, say:

> "I don't see a social media context file yet. Run the `social-media-context-sms` skill first to capture your voice and preferences — it makes every thread I write sound like you."

---

### Carousel

Before writing, read `.agents/social-media-context-sms.md` to understand the user's voice, tone, content pillars, and platform preferences. Match vocabulary, sentence structure, and emotional register.

If the file does not exist, say:

> "I don't see a social media context file yet. Run the `social-media-context-sms` skill first to capture your voice — it makes every carousel I write sound like you."

---

### Caption

Before writing, read `.agents/social-media-context-sms.md` to understand the user's voice, content pillars, target audience, and example captions if provided. Match vocabulary, sentence rhythm, emoji habits, and emotional register.

If the file does not exist, say:

> "I don't see a social media context file yet. Run the `social-media-context-sms` skill first to capture your voice and preferences — it takes about 5 minutes and makes every caption I write sound like you."

If the user wants to proceed without it, use neutral defaults and flag the limitation.

---

### Hook

Before generating hooks, read `.agents/social-media-context-sms.md` (if it exists) to understand the user's voice, tone, niche, and platform preferences. Adapt all output to match their established style.

---

## Input Gathering

### Post

Ask only for what the user has not already provided:

- **Topic or idea** — or a rough draft you want refined
- **Target platform(s)** — LinkedIn, Twitter/X, Threads, Bluesky, or multiple
- **Content type** — educational, storytelling, promotional, engagement, or personal
- **Specific angle or CTA** — what should the reader think, feel, or do?

If the user gives you a topic and a platform, start writing — don't over-ask.

---

### Thread

Ask only for what the user has not already provided:

- **Topic, key points, or source material** — the idea, draft, article, or notes to thread-ify
- **Target platform** — Twitter/X, LinkedIn, Threads, or another
- **Thread length preference** — short (3-5 posts), medium (7-10 posts), or long (10+)
- **Goal** — educate, tell a story, share a framework, or document a journey

If the user gives you a topic and a platform, start drafting — don't over-ask.

---

### Carousel

Ask only for what the user has not already provided:

- **Topic or key message** — the idea, framework, or insight the carousel will teach
- **Target platform** — LinkedIn, Instagram, Facebook, TikTok (photo carousel), Pinterest (Idea Pin); rules and slide counts differ per platform
- **Target slide count** — recommend 7–12 for LinkedIn, 8-10 for Instagram, 5-8 for Facebook, 6-12 for TikTok photo carousels, 6-10 pages for Pinterest Idea Pins
- **Goal** — educate, share a framework, list tips, tell a story, or present data

If the user gives you a topic and platform, start drafting. Don't over-ask.

---

### Caption

Ask only for what the user has not already provided:

- **The visual** — describe the image/video, attach it, or summarize what it shows
- **Target platform(s)** — Facebook, Instagram, TikTok, Pinterest, or multiple
- **Format** — feed photo, carousel, Reel/Short/TikTok video, story, or pin
- **Goal** — saves, shares, comments, follows, profile visits, link clicks, sales
- **Specific angle, offer, or CTA** — what action should the viewer take?

If the user hands you a clear visual and platform, start writing — don't over-ask.

---

## Formats

### Post

#### Post Structure by Platform


##### LinkedIn

**Format:**
- **Hook** (1-2 lines) — must earn the "see more" click; no throat-clearing
- **Body** — line break every 1-2 sentences; white space is readability
- **CTA** — question, directive, or invitation to engage

**Specs:**
- 1200-1500 characters is the optimal range; under 3000 to avoid truncation in feed
- No links in the post body — they suppress reach; drop the link in the first comment
- 3-5 hashtags at the very end, after the CTA
- First-person, specific, professional but not corporate
- Personal stories + data hooks perform best here

**Example structure:**
```
[Hook line 1]
[Hook line 2 — optional]

[Point 1 or story beat]

[Point 2 or insight]

[Point 3 or proof]

[CTA — question or call to action]

#Hashtag1 #Hashtag2 #Hashtag3
```

**Example LinkedIn post output:**

```
The worst career advice I ever got: "Just keep your head down and do great work."

I did that for 3 years. Nobody noticed.

Then I started sharing what I learned — publicly, on LinkedIn.
Not because I'm an expert. Because documenting the process is the process.

Within 6 months:
→ 2 speaking invitations
→ 1 inbound job offer
→ A network that actually knows what I do

Great work matters. But invisible work stays invisible.

What's one thing you learned the hard way about visibility?

#careers #personalbrand #linkedin
```

---

##### Twitter / X

**Format:**
- Hook → Core message → CTA — all in one tight unit
- Under 280 characters for single tweets
- Thread format if the idea needs more space (see social-writer)

**Specs:**
- 0-2 hashtags maximum — hashtag stuffing kills reach on X
- No fluff — cut every word that doesn't earn its place
- Contrarian, bold, and question hooks get the most replies and quote-posts
- Conversational > authoritative; punchy > polished

---

##### Threads

**Format:**
- Conversational tone — write like you're texting a smart friend
- Can run longer than a tweet with less structural pressure than LinkedIn
- No established hashtag culture — skip them or use 1 at most

**Specs:**
- 500-character limit per post (but posts can be standalone, not thread-format)
- Relatable, human, a little raw — polish is suspicious here
- Empathy and story-opener hooks land best on Threads
- First-person specific experience outperforms advice-framing

**Example Threads post output:**

```
honestly the hardest part of content creation isn't writing.
it's hitting publish when you're not sure anyone cares.
the people who win are the ones who post anyway.
```

---

##### Bluesky

**Format:**
- Concise, authentic, 300-character limit
- Clever > corporate — the community is allergic to marketing language
- Wit and genuine perspective outperform "growth hacks"

**Specs:**
- No hashtag culture yet — skip them
- Self-aware humor and dry observation perform well
- Treat it like early Twitter — raw, real, direct
- Contrarian and confession hooks fit the culture best

---

#### Visual-First Platforms


The platforms below are visual-first: an image or video carries the attention and the post copy is the supporting caption. The rules here cover the essentials for writing a single post on each one. **For deeper guidance on visual captions — including Reels, Shorts, photo carousels, and pin descriptions — use `social-writer`.**

##### Facebook

**Format:**
- Conversational, story-driven, personal — Facebook rewards posts that read like a friend talking
- Hook in line 1; truncation kicks in around 477 chars on desktop, ~120 chars on mobile
- Links work in the body and are not suppressed the way they are on Instagram

**Specs:**
- **40-80 characters** is the soft sweet spot for highest engagement on photo posts; storytelling captions can run 300-500 chars
- 1-3 hashtags max — only use them if branded or community-specific
- Tag relevant Pages and people to boost reach into their networks
- A direct question at the end consistently outperforms statements
- Native video and personal stories outperform link drops

---

##### Instagram

**Format:**
- The first **125 characters** decide whether the rest gets read — caption truncates with "...more" after that on mobile
- Hook in line 1 must do the work of a headline
- Body builds on the visual; CTA closes on a save or share

**Specs:**
- 2200 character limit; high performers span the full range — one-liners to mini-essays
- **3-10 hashtags** — mix branded, niche, and broader community tags; place at the end of the caption or in the first comment
- **No clickable links in captions** — direct viewers to "link in bio" or use the Reels/Stories link sticker
- Always write **alt text** in the accessibility settings for reach and accessibility
- Tag collaborators, locations, and products to expand distribution
- For Reels: caption is secondary to the on-screen hook; a tight written hook still drives saves and shares

**Caption length by format:** photo feed 80-300 chars, carousel 200-800 chars, Reel 100-300 chars, Story rarely read.

---

##### TikTok

**Format:**
- The video carries the hook — the caption adds context, a punchline, or a search keyword
- First line should reinforce or extend the on-screen hook
- Conversational, low-polish, native voice — overproduced captions feel like ads

**Specs:**
- 2200 character limit (expanded from 300 in 2022); most high-performers stay **under 150 characters**
- **3-5 hashtags** — mix one broad, one mid-tier niche, a few specific topical
- **TikTok SEO matters** — the caption is indexed for in-app search; include keywords your audience would type
- Mention sounds, trends, and creators when relevant
- Listicle setups, curiosity gaps that finish in the video, and "Part 1" framing perform well

---

##### Pinterest

**Format:**
- Pinterest is a **search engine**, not a social feed — copy is SEO text, not lifestyle prose
- Pin **title** and **description** are separate fields and both matter
- Hashtags are effectively ignored — rely on natural keywords

**Specs:**
- **Title:** 100 char limit — front-load the primary keyword, write like a headline a searcher would click
- **Description:** 500 char limit — natural, keyword-rich sentences describing what the pin is for and who it helps
- **Link** goes in the dedicated link field, not in the caption
- No emojis in titles (lowers click-through); 0-1 in description if it fits the tone
- Long-tail framings — "small kitchen organization ideas for renters" beats "kitchen ideas"
- "How to," "ideas for," "best [X] for [Y]" framings match how people search

---

##### YouTube

YouTube has three distinct post surfaces — long-form video, Shorts, and Community posts. Each plays by different rules.

**Long-form video (title + description):**
- **Title:** 100 char limit; **60-70 chars** is the sweet spot to avoid truncation. Front-load the primary keyword + a curiosity gap or specific number
- **Description:** 5000 char limit. First 150 chars are the hook (above the "...more" fold). Below: 1-2 paragraph summary, **timestamps/chapters**, useful links, hashtags (3 max — first hashtag becomes the clickable tag above the title)
- Pin a top comment for the primary CTA when description visibility isn't enough

**Shorts:**
- Caption stays under 150 characters — Shorts are discovered via swipe, not search
- Include `#shorts` for Shorts shelf eligibility
- Soft CTA: "subscribe for more," "full video on my channel"

**Community posts:**
- Text-first, similar tone to Facebook
- Polls, questions, and quick context drive return visits when the next video drops
- Optional image attachment

**Specs across surfaces:** 3 hashtags max in descriptions; specific numbers and "how I" framings perform well; clickbait that the video doesn't deliver gets punished by retention drop.

---

### Thread

#### Thread Architecture


Every thread has three distinct zones: the **hook**, the **body**, and the **closer**.

##### Post 1 — Hook

The hook post must do two jobs simultaneously: stand alone as a compelling post and compel the reader to click through the entire thread.

> **Always use the `social-writer` skill to write the first post.** Do not draft the first post freehand. Invoke `social-writer` to generate 5-7 variants across different patterns (contrarian, question, story opener, statistic, bold claim, empathy, before/after, confession), then pick the strongest one for the thread's goal and platform. This is non-negotiable — the first post determines whether the thread gets read at all.

- **Keep it extremely short — one or two lines maximum.** A long first post kills the thread before it starts. Dense opening posts signal "this is going to be work to read" and readers scroll past.
- **Be ruthlessly specific.** Generic openers lose. Name the exact number, the exact pain, the exact transformation, or the exact claim. "I grew my audience" is weak; "I went from 200 to 20,000 followers in 6 months" is specific.
- **Make a promise** — what will the reader know, feel, or be able to do after this thread?
- On Twitter/X: include a thread signal ("A thread:" or "🧵") on the same line or immediately after the hook.
- The hook must be strong enough to perform as a standalone post — most readers decide here.

**Real-world example of a high-performing first post:**

```
50 THINGS TO DO INSTEAD OF WASTING ANOTHER YEAR (start them in April):
```

_Stats: 9K likes, 50 comments, 1.7K reposts, 1.7K shares._

Why it works:

- **One line.** No setup, no preamble — the promise lands instantly.
- **Specific number (50).** "A few things" would die; "50 things" signals scale and saves-worthiness.
- **Loss aversion.** "Wasting another year" taps a real fear — the reader feels the cost of scrolling past.
- **Urgency anchor.** "Start them in April" makes it timely and actionable, not evergreen filler.
- **Clear thread signal (1/12).** Readers know exactly how much is coming and commit to the ride.
- **All caps on the promise.** Treats the hook like a headline, not a sentence — scannable in a crowded feed.

##### Body Posts

Each body post carries one idea, one example, or one step. No cramming multiple points into a single post.

- **One idea per post** — if a post needs a "and also…", split it
- **Each post stands alone** — a reader who jumps in mid-thread should follow it without context
- **Format each post for readability** — use empty lines between lines or short groups of lines to create white space. Never stack more than 2-3 lines without an empty line break. Use one of these spacing patterns within each post:
  - **Single-line rhythm:** one line, empty line, one line, empty line
  - **Grouped rhythm:** one line, empty line, two lines, empty line, one line
  - Dense text blocks kill thread engagement — when in doubt, add the line break
- **Transitions build momentum** — end each post with a hint of what comes next or a micro-payoff that makes the next post feel earned
- **Vary post length** — mix short punchy posts (1-2 lines) with longer explanatory ones; the rhythm prevents fatigue
- **End posts on curiosity hooks** — a short cliffhanger or unresolved tension keeps readers scrolling

##### Final Post — Closer

The closer lands the thread and tells the reader what to do next.

- **Summarize the key takeaway** — one sentence that distills the entire thread
- **Strong CTA** — follow for more, repost the first tweet, reply with their situation, DM for a resource
- **Optional self-plug** — if relevant, mention a product, newsletter, or service without making it the main event
- On Twitter/X: the closer is also the best post to quote-tweet the opening for algorithmic boost

---

#### Thread Formats


Choose the format before writing. The format determines the pacing, body structure, and closing approach.

##### 1. Listicle

**Best for:** Tactical advice, tools, habits, mistakes, recommendations

**Structure:** "[N] things about [topic]" — dedicate one post per item. Open with the list promise, deliver each item in sequence, close with the meta-lesson the list reveals.

**Example opener:** "7 writing habits that doubled my output in 90 days. (A thread:)"

**Example listicle thread (3 posts shown):**

```
1/ 7 writing habits that doubled my output in 90 days.

(A thread:)

2/ Habit 1: Write the hook last.

Your opening line is the most important sentence.
Write the full post first, then return and craft a hook that earns the read.

Most people do this backwards.

3/ Habit 2: One idea per post.

The #1 reason posts lose readers: they try to say too much.
Pick one insight. Build everything around it.

Resist the urge to add "and also."
```

---

##### 2. Story Arc

**Best for:** Personal journey, case study narrative, lessons from failure or success

**Structure:** Setup → Conflict → Resolution → Lesson

- Setup: who, where, when — give the reader a character to root for
- Conflict: the problem, the mistake, the obstacle
- Resolution: what changed, what worked, what was learned
- Lesson: the transferable insight the reader can apply

**Example opener:** "3 years ago I was about to quit. Today I run a 7-figure business. Here's the thread I wish someone had written for me then."

---

##### 3. Framework

**Best for:** Step-by-step process, system, method, or repeatable playbook

**Structure:** Name the framework → define each step → show the output

- Give the framework a name — named frameworks are more memorable and shareable
- One post per step; include the step number for scannability
- Close with the result someone gets from applying it correctly

**Example opener:** "The 5-step framework I use to write a month of content in one afternoon. (Save this thread.)"

---

##### 4. Breakdown

**Best for:** Analyzing a real example — a viral post, a company strategy, a historical event

**Structure:** Present the subject → examine each component → extract the lesson

- Lead with why this specific example is worth dissecting
- Walk through what worked (or failed) component by component
- Extract a principle the reader can apply to their own work

**Example opener:** "This post got 2 million impressions. I broke down exactly why it worked. Here's what I found:"

**Example breakdown thread closer:**

```
7/ The takeaway:

This post worked because it did 3 things most posts don't:
→ Led with a specific, surprising number
→ Showed the work, not just the result
→ Made the reader feel like they could do it too

That's the formula. Save this thread and use it on your next post.

Follow @handle for one content breakdown every week.
```

---

##### 5. Contrarian

**Best for:** Challenging conventional wisdom, reframing a popular belief, sparking debate

**Structure:** State the contrarian claim → acknowledge the common belief → present your evidence → restate the claim with nuance

- The opening post must be bold enough to provoke — but not so extreme it loses credibility
- Use data, examples, or direct experience to back the claim
- Close by acknowledging the nuance — absolute contrarianism reads as performance, not insight

**Example opener:** "Stop posting every day. It's actively hurting your growth. Here's the data:"

---

#### Platform-Specific Threading


##### Twitter / X

- **280 characters per post** — every word earns its place
- **Number each post** — "1/" at the end of the first post, "2/", "3/" on each subsequent post; number signals this is a thread worth following
- **Thread as a self-reply chain** — post 1 live, reply to yourself for posts 2 onward
- **Short posts punch harder** — 1-2 tight sentences beat a paragraph
- Use the closer to quote-tweet the opener for a second reach window

**Example Twitter/X thread format:**

```
1/ Stop posting every day. It's actively hurting your growth.

Here's the data: 🧵

2/ I tracked 200 accounts for 6 months.

The ones posting daily averaged 1.8% ER.
The ones posting 3x/week averaged 4.3% ER.

More isn't better. Better is better.

3/ Why?

Daily posting forces you to fill slots.
3x/week lets you choose your best ideas.

The algorithm rewards engagement rate, not volume.
```

##### LinkedIn

- **Longer posts per entry** — LinkedIn readers expect more depth; each post in a series can be 200-600 characters
- **Each post links to the next** — end each post with "Part 2 of N: [link]" or direct readers to follow for the next installment
- **Publish as separate posts, not replies** — LinkedIn has no native threading; a series is a sequence of standalone posts connected by copy
- **Label the series** — use a consistent label like "Thread (2/5):" at the top of each post

##### Threads (Meta)

- **Conversational, no strict length limit** — write like you're texting a smart friend
- **Native thread format exists** — use it; Threads supports reply-chain threads natively
- **No hard character ceiling pressure** — let posts breathe; 1-3 short paragraphs per post is fine
- **Tone is casual** — polish is suspicious here; raw and real outperforms polished and corporate

##### Facebook

- **No native threading** — a series is a sequence of standalone posts, similar to LinkedIn
- **Label each part** — "Series (1/5):" or "Part 1 of 5" at the very top of each post
- **Pin the first post** to the Page or Profile while the series is running so latecomers can find Part 1
- **Each post can be longer** — 200-500 chars per post, conversational and story-driven
- **Cross-link between parts** — close each post with "Part 2 drops Tuesday" or pin a comment with the link to the next/previous part
- **Tone:** community-forward, personal, story-led — Facebook rewards posts that feel like a human, not a brand

##### Instagram

Instagram has no native thread mechanism, but three formats can carry a multi-part series:

- **Reel series** — "Part 1," "Part 2" labelled in the on-screen text **and** in the first line of the caption. Pin Part 1 to the profile grid while the series is running. Use a consistent thumbnail style so the series is recognisable in the grid. Drive comments with "Drop a 🍿 if you want Part 2" — comment volume gates whether Part 2 gets shown to the same audience.
- **Carousel as thread** — a single 10-slide carousel **is** a thread. One idea per slide, hook on slide 1, payoff on slide 10. See `social-writer` for slide-by-slide structure.
- **Story series** — sequential 24-hour Stories with consistent on-image labels ("1/6," "2/6"). Use a Highlights cover so the series is preserved past 24 hours.

**Rules across all three:**
- The hook on Part 1 must promise the full series payoff, not just the first installment
- 3-10 hashtags on each post; reuse the same set for series recognition
- "Save" and "Share" are the engagement signals that compound across the series

##### TikTok

TikTok is the strongest native fit for video threads outside of X.

- **Numbered video series** — "Part 1," "Part 2" labelled in the on-screen text **and** in the caption first line; the algorithm tends to surface later parts to viewers who watched earlier ones if you tag consistently
- **"Reply to comment" videos** — answer a top comment from Part 1 as Part 2; this format compounds reach because the prior video drives discovery
- **Hook each part independently** — every video must stand alone in the FYP; you cannot assume the viewer saw Part 1
- **Pin Part 1 to your profile** — so viewers who land on Part 7 can navigate back to the start
- **Caption per part:** include "Part X" + the search keyword for that specific part; TikTok captions are indexed for in-app search
- **3-5 hashtags per part** — keep one consistent series-specific tag (e.g., `#mycoldemailseries`) so viewers can browse the full set
- **Mention the series in voiceover too**, not just on-screen — accessibility plus retention

##### YouTube

YouTube treats series as first-class content via **Playlists** for long-form and **Series links** for Shorts.

**Long-form video series:**
- Bundle all parts into a **Playlist**; link the playlist URL above the description fold on every video
- Title each part: `"[Series Name] — Part X: [Specific Topic]"` so search and suggested-videos rank them together
- Use the **end screen** to autoplay the next part
- Reference earlier parts in the first 30 seconds of voiceover; reference later parts in the closing 30 seconds
- Keep thumbnails visually consistent (same colour, frame, or graphic) so the series is recognisable in suggested results

**Shorts series:**
- **"Part 1 / Part 2"** labelled in the on-screen text and the caption — same rules as TikTok
- Include `#shorts` plus a series-specific hashtag on every part
- Pin the first Short to the Shorts shelf on the channel page
- Use **chapters in long-form video descriptions** to reference Shorts: "Want the long version? Watch the full breakdown: [link]"

**Community posts as bridges:**
- Drop a Community post between video parts to keep the audience warm — poll, question, behind-the-scenes
- Use it to ask: "What should Part 3 cover?" — generates comments and shapes the series

##### Pinterest

Pinterest doesn't natively support threads or sequential parts the way social platforms do. Use these workarounds when a series concept is genuinely useful:

- **Idea Pins (multi-page pins)** — up to 20 pages in a single pin, swipeable; functions as a self-contained thread. See `social-writer` for slide-by-slide structure
- **Topic-clustered Boards** — pin Part 1 / Part 2 / Part 3 as separate pins to the same board with consistent titling ("Cold Email Series — Part 1: Subject Lines," "Part 2: Opening Lines"); the board becomes the thread
- **Link each pin** to its respective long-form article or video — Pinterest is a search engine, so each pin needs to stand alone in search results
- **Skip explicit "thread" framing in titles** — searchers don't search for "Part 2"; lead with the keyword and append the part number

If the user wants a true sequential narrative on Pinterest, redirect to an Idea Pin or move the thread to another platform.

---

#### Pacing Tips


- **Vary post length intentionally** — a long explanatory post lands harder after two short punchy ones
- **Use short punchy posts as palate cleansers** — one-liners between heavier posts reset the reader's attention
- **End posts on curiosity** — "But here's where it gets interesting…" or an unresolved question pulls the reader to the next post
- **Don't resolve too early** — if you give away the core insight in post 3 of a 10-post thread, the rest feels like filler; pace the payoff
- **Number posts explicitly on X** — readers need to know how far they are and how much is left

---

### Carousel

#### Carousel Structure


Every carousel has four zones: the **cover**, the **context**, the **body**, and the **CTA**.

##### Slide 1 — Cover

The cover slide must earn the swipe. It is your hook.

- **Bold headline** — one punchy, specific line that promises value
- **Subtitle** — one sentence that makes the promise concrete (what will they learn or get?)
- Keep it clean and scannable — two to three lines maximum
- Treat this like a hook: if this slide ran as a standalone post, would it earn attention?

**Examples:**
- Headline: "7 signs your content strategy is broken" / Subtitle: "And exactly how to fix each one."
- Headline: "The framework I use to write every LinkedIn post" / Subtitle: "Steal it."
- Headline: "I grew from 0 to 10K followers in 90 days" / Subtitle: "Here's what actually worked."

---

##### Slide 2 — Context

Set the stage. Frame the problem or establish why this topic matters.

- One to two short sentences
- Address the reader's pain, gap, or curiosity directly
- This slide is the bridge between the hook and the value — don't skip it

**Examples:**
- "Most people post consistently for 30 days, see no results, and quit. Here's what they're missing."
- "Content strategy sounds complicated. It doesn't have to be. Here's the simple truth."

---

##### Slides 3–N — Body

One point per slide. This is non-negotiable.

- **Bold header** — the key phrase or lesson of this slide (8 words or fewer)
- **Supporting text** — max 30 words per slide body
- Use formatting cues: `→` for emphasis, numbered lists for steps, bold key phrases
- End each slide on a micro-cliffhanger or curiosity gap — make the reader swipe
- The last word of each slide should make the next slide feel necessary

**Slide body patterns:**
- **Tip slide:** Bold header + 1–2 lines of context or example
- **Step slide:** "Step [N]:" + what to do + why it works (one sentence)
- **Contrast slide:** Wrong way → Right way, formatted as a two-line contrast
- **Stat slide:** Surprising number + one-sentence insight

---

##### Final Slide — CTA

Close with clarity. Don't waste the last slide.

- **Summary line** — one sentence capturing the core takeaway
- **CTA** — one specific action: follow, save, share, comment, or DM
- **Optional:** author name or handle for shareability

**Examples:**
- "Save this if you're building your content strategy. Follow for one tactical post every week."
- "The best time to fix your content strategy was 6 months ago. The second best time is now. → Follow for more."

---

#### Carousel Formats


Choose the format that fits the user's topic and goal.

##### 1. Listicle

**Structure:** "[N] tips / mistakes / lessons / tools" — one per slide

**Best for:** Quick wins, resource lists, common mistakes

**Cover example:** "9 LinkedIn mistakes killing your reach"

**Example listicle slide:**

```
---
Slide 4 (Mistake #3)
Header: Posting links in the body
Body: LinkedIn suppresses posts with external links. Move the link to your first comment — reach jumps 30-40%.
---
```

---

##### 2. Framework

**Structure:** Step-by-step process, numbered slides with clear progression

**Best for:** Teaching a repeatable method, showing a system, documenting a process

**Cover example:** "The 5-step framework I use to write every viral post"

---

##### 3. Before / After

**Structure:** Contrast slides alternating between the wrong approach and the right approach

**Best for:** Reframing bad habits, showing transformation, teaching by contrast

**Cover example:** "You're writing content wrong. Here's the fix."

---

##### 4. Data Storytelling

**Structure:** One surprising stat per slide, each followed by a one-sentence insight

**Best for:** Research-backed content, thought leadership, building credibility

**Cover example:** "I analyzed 200 top LinkedIn posts. Here's what I found."

---

##### 5. Mini Case Study

**Structure:** Problem → Approach → Result → Lesson, each as one or two slides

**Best for:** Personal stories, client wins, experiments, retrospectives

**Cover example:** "How I doubled my engagement in 30 days (without posting more)"

**Example case study slide pair:**

```
---
Slide 3 (The Problem)
Header: My posts were getting 200 impressions
Body: I was posting every day. Writing for an hour each time. Nobody cared.

---
Slide 4 (The Shift)
Header: I changed one thing
Body: I stopped writing about what I knew and started writing about what I struggled with. Engagement tripled in 2 weeks.
---
```

---

#### Writing Guidelines


**Headlines do the heavy lifting.** People skim carousels. If the bold header on each slide doesn't communicate the point on its own, rewrite it.

**Max 30 words per slide body.** Carousels are visual. Crowded slides get abandoned. If you're over 30 words, split into two slides.

**Use formatting cues intentionally:**
- `→` signals direction, contrast, or emphasis
- Numbered lists signal process and progression
- **Bold key phrases** pull the eye to what matters

**Each slide should create a reason to swipe.** End on a partial thought, a number ("…and that's just number 3"), or a teaser ("The next one surprised me").

**Curiosity gaps sustain momentum.** The reader should always feel like the best part is one swipe away.

**Write the cover last.** Once you know what the carousel delivers, you can write the cover that earns it.

---

#### Platform-Specific Rules


The body structure (cover → context → body → CTA) is universal. The specs below change per platform — slide count, slide ratio, text density, and what role the post caption plays.

##### LinkedIn

- **Format:** PDF document upload (the "document post") rendered as a swipeable carousel; or native multi-image post
- **Slide count:** 7-12; sweet spot is 9-10
- **Slide ratio:** 1:1 (1080x1080) or vertical 4:5 (1080x1350); vertical takes more screen real estate in feed
- **Text density:** can carry more text per slide than Instagram — LinkedIn readers expect depth
- **Post caption** (text below the carousel): hook + 1-2 paragraph teaser of what the carousel covers; **no link in body** — drop it in the first comment
- **Hashtags:** 3-5 at the end of the caption
- **Pin a CTA comment** with the link or follow-up resource

##### Instagram

- **Format:** native carousel post — up to **10 slides** (hard cap), or up to 20 with the recent expansion in some accounts
- **Slide count:** 8-10 is the sweet spot; first slide is the cover
- **Slide ratio:** 1080x1350 (4:5) for maximum vertical real estate, or 1080x1080 (1:1) — never landscape
- **Text density:** lower than LinkedIn — Instagram readers fatigue on dense slides; max ~30 words per slide body, headers as large readable text
- **Post caption:** hook in line 1 (first 125 chars before "...more"), 200-800 chars total, save/share CTA at the end
- **Hashtags:** 3-10, end of caption or first comment
- **Alt text:** write it in the accessibility setting on each slide
- **Save and share** are the primary engagement signals — every carousel should explicitly invite both: "Save this for later," "Send to a friend who needs this"
- **Loop the last slide back to the first** if appropriate — re-engagement boosts the algorithm

##### Facebook

- **Format:** multi-photo post or native carousel ad format (organic carousels are less common but supported)
- **Slide count:** 5-8; longer carousels underperform here vs. Instagram
- **Slide ratio:** 1:1 works best across feed, Stories, and right-rail
- **Text density:** moderate — Facebook readers tolerate more on-image text than Instagram but less than LinkedIn
- **Post caption:** conversational, story-led, 200-500 chars; question CTA at the end
- **Hashtags:** 1-3 max, only if branded or community-specific
- **Tag relevant Pages** to expand reach into their networks

##### TikTok (photo carousel)

TikTok introduced photo carousels (also called "photo mode" or "image post") in 2022 — an alternative to video that has its own algorithmic surface.

- **Format:** swipeable image post, vertical
- **Slide count:** 6-12; goes up to 35 photos but keep it tight — viewers swipe fast
- **Slide ratio:** 9:16 vertical (1080x1920) — same as TikTok video
- **On-image text:** **the on-image text IS the hook**. Put the headline on slide 1 in large readable text, not in the caption. Keep on-image text under 6 words per slide for legibility on small screens
- **Post caption:** under 150 chars typically; matches TikTok video caption rules — punchline, search keyword, or curiosity gap
- **Hashtags:** 3-5, including a niche-specific tag and a broad tag
- **Music:** add a trending audio track even though it's a photo carousel — TikTok rewards carousels with audio with broader distribution
- **Looping carousels** with a punchline reveal on the last slide get rewatched, which boosts reach
- **Native voice:** low-polish, native, conversational — overproduced photo carousels feel like ads and underperform

##### Pinterest (Idea Pin)

Pinterest's swipeable multi-page format is called an **Idea Pin** (formerly "Story Pin").

- **Format:** vertical, full-screen, multi-page Idea Pin
- **Page count:** 6-10 pages; up to 20 supported but viewer drop-off is steep past 10
- **Page ratio:** 9:16 vertical (1080x1920) — full-bleed
- **Each page is its own searchable surface:** treat the **first page as the search-keyword cover** — title and on-image text both indexed
- **On-page text:** keyword-led, scannable, no walls of text; one teaching point per page
- **Topic tags:** Pinterest has a dedicated topic-tag field for Idea Pins (different from regular pin descriptions); add 5-10 specific tags from Pinterest's predefined topic list
- **No external link on individual pages** — Idea Pins don't carry per-page links the way regular pins do; use the description and creator profile to point traffic
- **Hashtags:** still effectively ignored on Pinterest; lean on natural keywords in the title and on-page text
- **Voiceover or recipe/list overlay** features are supported and boost completion rate
- **Save** is the primary engagement signal — write each page so a saver can return to it as a standalone reference

##### Carousel Caption vs. Slide Copy

The **slide copy** lives on the image. The **post caption** lives below the carousel on platforms that support it (LinkedIn, Instagram, Facebook, TikTok). Write them together but don't duplicate:

- The slides carry the value
- The caption sets up the swipe and closes with the CTA
- For deeper guidance on writing the post caption itself per platform, use **social-writer**

---

#### Output Format


Output each slide as a clearly labeled block. Use this structure:

```
---
Slide 1 (Cover)
Headline: [headline text]
Subtitle: [subtitle text]

---
Slide 2 (Context)
[body text]

---
Slide 3 ([topic of slide])
Header: [bold header]
Body: [supporting text — max 30 words]

---
[continue for all slides]

---
Slide N (CTA)
Summary: [one-sentence takeaway]
CTA: [follow / save / share / comment action]
```

---

#### Example Output


**Topic:** How to write better LinkedIn posts
**Format:** Framework (5 steps)
**Slide count:** 8

---
Slide 1 (Cover)
Headline: The 5-step framework behind every high-performing LinkedIn post
Subtitle: Most people skip step 2. That's why their posts don't land.

---
Slide 2 (Context)
Writing LinkedIn posts isn't hard. Writing posts people actually read is.
The difference comes down to structure — and most people are winging it.

---
Slide 3 (Step 1: Hook)
Header: Step 1 — Write the hook last
Body: Your opening line is the most important sentence. Write the full post first, then return to craft a hook that earns the read.

---
Slide 4 (Step 2: One idea)
Header: Step 2 — One idea per post
Body: The #1 reason posts lose readers: they try to say too much. Pick one insight. Build everything around it. → Resist the urge to add "and also."

---
Slide 5 (Step 3: Short paragraphs)
Header: Step 3 — Break every paragraph at two lines
Body: White space is not wasted space. It's what makes your post scannable on mobile, where 80% of LinkedIn is read.

---
Slide 6 (Step 4: Proof)
Header: Step 4 — Add one specific detail
Body: Specificity builds credibility. "I grew 3,000 followers" is generic. "I grew 3,000 followers in 47 days by posting every Tuesday at 8am" is a post.

---
Slide 7 (Step 5: CTA)
Header: Step 5 — End with a direction
Body: Don't just stop. Ask a question. Tell them to save it. Invite a reply. → Endings with a clear action get 2–3x more comments than posts that just… end.

---
Slide 8 (CTA)
Summary: Great LinkedIn posts aren't written — they're structured.
CTA: Save this framework. Use it on your next post. Follow for one writing tip every week.

---

### Caption

#### Universal Caption Anatomy


Every visual-platform caption has three jobs, in this order:

1. **Hook** — first 1-2 lines, before the truncation point. Earns the "...more" tap.
2. **Payoff** — the value, story, or insight the visual sets up
3. **CTA** — clear next action: save, share, comment, follow, click, shop

The visual carries the attention. The caption carries the meaning.

---

#### Caption Structure by Platform


##### Facebook

**Format:**
- Conversational, story-driven, personal — Facebook rewards posts that feel like a friend talking
- Hook in line 1 (truncation kicks in around 477 characters on desktop, ~120 on mobile)
- Use line breaks for readability; dense paragraphs underperform
- Links work in the body and do not get suppressed the way they do on Instagram

**Specs:**
- Soft sweet spot: **40-80 characters** for highest engagement on photo posts; longer storytelling captions (300-500 chars) work for personal posts and community content
- 1-3 hashtags max — Facebook hashtags exist but rarely drive reach; only use them if they're branded or community-specific
- Emojis are welcome but optional; avoid over-stacking
- Tag relevant Pages and people when natural — boosts reach into their networks
- A direct question at the end consistently outperforms statements

**What works:**
- Personal stories and family/community moments
- Behind-the-scenes and "look what happened" framing
- Polls, "this or that" questions, and discussion prompts
- Local context and named places

**Example Facebook caption:**

```
Three years ago we opened the bakery with one oven and a loan from my mom.

This morning we hit our 10,000th loaf. 🍞

Stopping for a second to say thank you to every regular who told a friend about us.

Who's your favourite neighbourhood spot we should support next?
```

---

##### Instagram

**Format:**
- The first **125 characters** decide whether the rest gets read — caption truncates with "...more" after that on mobile
- Hook in line 1 must do the work of a headline
- Body builds on the visual, never just describes it
- Strong CTA at the end that matches Instagram's two key engagement signals: **saves** and **shares**

**Specs:**
- 2200 character limit; high-performing captions span the full range from one-liners to mini-essays
- **Hashtags:** 3-10 is the current sweet spot. Mix branded, niche, and broader community tags. Place them at the very end of the caption or in the first comment — both work; consistency matters more than location
- **No clickable links in the caption** — direct viewers to "link in bio" or use Instagram's link sticker in stories
- Emojis are part of the language, not decoration; use them to break up text and add tone
- **Always write alt text** in the accessibility settings — important for reach and accessibility
- Tag collaborators, locations, and products to expand distribution
- For Reels: the caption is secondary to the on-screen hook, but a strong written hook still drives the share/save

**What works:**
- Hooks that promise a specific payoff: "3 mistakes I made," "the one thing I wish I knew"
- Story openers that mirror the visual moment
- Save-bait CTAs: "Save this for later," "Bookmark this for your next trip"
- Share-bait CTAs: "Send this to the friend who needs it"
- "Comment X for the link" mechanics for Reels and feed posts

**Caption length guide:**
- **Photo feed post:** 80-300 characters typically
- **Carousel:** 200-800 characters (carousel captions can be deeper since the visual already commits the viewer)
- **Reel:** 100-300 characters; the video is the hook, the caption is the punchline or context
- **Story:** keep on-image text short; off-image caption is rarely seen

**Example Instagram Reel caption:**

```
I quit caffeine for 30 days. The first week was a horror movie.

What actually changed by day 30 — full breakdown in the video 👆

Save this if you've been thinking about it.
Send it to the friend who's tried (and failed) three times.

#caffeinefree #habits #30daychallenge #healthcontent #wellnessjourney
```

---

##### TikTok

**Format:**
- The video carries the hook — the caption adds context, a punchline, or a search keyword
- First line should reinforce or extend the on-screen hook
- TikTok captions are increasingly long-form; treat them as searchable text, not throwaway labels
- Conversational, low-polish, native voice — overproduced captions feel like ads

**Specs:**
- **2200 character limit** (expanded from 300 in 2022) — use the room when it adds value, but most high-performers stay under 150 characters
- **3-5 hashtags** is the working range; mix one broad (#fyp, #foryou are not magic), one mid-tier niche, and a few specific topical tags
- **TikTok SEO matters:** the caption is indexed for in-app search. Include the keywords someone would type to find this video
- Mention sounds, trends, and creators when relevant ("@username taught me this")
- Emojis are conversational; one or two work better than rows of them

**What works:**
- Curiosity gaps that finish in the video: "Wait for it," "I was not ready for what happened at 0:32"
- Listicle setups: "3 things I learned working at..."
- Direct questions that invite a response in comments
- "Part 1" / series framing to drive follows and return views
- Searchable phrasings — write the way your audience searches

**Example TikTok caption:**

```
the email template that got me 3 client replies in one week 👇

steal it, change the subject line, send it tomorrow

#coldemail #freelancetips #b2bmarketing #saleshacks
```

---

##### Pinterest

**Format:**
- Pinterest is a **search engine**, not a social feed — captions are SEO copy, not lifestyle prose
- Pin **title** is its own field (100 character limit) and is the most important search signal
- Pin **description** (the "caption") is up to 500 characters and supports the title with keyword-rich, helpful detail
- Hashtags exist but Pinterest's own help docs and creator data show they're effectively ignored — **do not rely on hashtags**; rely on natural keywords

**Specs:**
- **Title:** 100 character limit — front-load the primary keyword, write like a headline a searcher would click
- **Description:** 500 character limit — natural, keyword-rich sentences that describe what the pin is for and who it helps
- **Link** goes in the dedicated link field on the pin, not in the caption
- Avoid stuffing — Pinterest penalises spammy keyword-stacking; write for a human searcher first
- No emojis in titles (lowers click-through); 0-1 emojis in description if it fits the tone
- Include the value proposition: who it's for, what they'll get, why they should save

**What works:**
- Long-tail, specific keywords: "small kitchen organization ideas for renters" beats "kitchen ideas"
- "How to," "ideas for," "best [X] for [Y]" framings — they match how people search
- Numbers, year, and specifics: "15 budget-friendly..." or "2025 trends..."
- Niche modifiers (style, season, audience, room, budget, skill level)

**Example Pinterest pin:**

```
Title: Small Kitchen Organization Ideas for Renters (No Drilling Required)

Description: 15 renter-friendly ways to organize a tiny kitchen without damaging walls or losing your deposit. Includes adhesive hooks, tension rods, stackable bins, and over-door storage that actually works in apartments under 600 sq ft. Perfect for first apartments, college rentals, and anyone who moves often.
```

---

##### YouTube

**Format:**
- YouTube is a hybrid: a **search engine** (long-form videos) plus a **scroll feed** (Shorts) plus a **timeline** (Community posts)
- Three distinct caption surfaces — **title**, **description**, and **on-Short caption** — each with its own rules
- Long-form descriptions are read more like SEO + utility text than narrative captions; Shorts captions are tighter and more like TikTok
- The **first 100-150 characters** of any description show above the "...more" fold on both desktop and mobile

**Specs:**

- **Title (long-form video and Shorts):** 100 character limit; **60-70 characters** is the sweet spot to avoid truncation in search and suggested results. Front-load the primary keyword + a curiosity gap or specific number. Avoid clickbait that the video doesn't deliver — retention drop is punished by the algorithm.
- **Description (long-form):** 5000 character limit. Use the first 150 chars as the hook. Below the fold: a 1-2 paragraph summary, **timestamps/chapters** (helps watch time and SEO), useful links, social/CTA links, hashtags (3 max — appear above the title; pick the most relevant). Pin a top comment for the primary CTA or link if engagement matters more than description visibility.
- **Description (Shorts):** much shorter — under 150 characters typically; Shorts are discovered through swipe, not search, so caption is supporting text plus a soft CTA ("subscribe for more," "full video on my channel")
- **On-screen caption / on-Short text:** keep the on-screen hook under 6 words; YouTube auto-captions handle accessibility separately
- **Hashtags:** 3 max in the description; the first hashtag becomes the clickable tag above the title. **#shorts** is required-ish for Shorts to be eligible for the Shorts shelf
- **Tags field:** legacy and largely deprioritized — title, description, and thumbnail carry far more weight; don't over-invest in tags
- **End screens / cards:** referenced from the description ("End screen at 9:47," "Cards link to...")
- **Community posts:** text-first, similar to Facebook in tone; great for asking questions, sharing context, and warming the audience between video drops

**What works:**

- **Titles:** specific numbers, contrast, and "how I" framings — "How I Wrote 50 Newsletters in One Weekend (and Why You Shouldn't)"
- **Descriptions:** lead with the value proposition in line 1, drop chapters at minute marks, keep links above the fold for high-intent viewers
- **Shorts captions:** punchline that the video sets up, a curiosity tag, or a search keyword the audio doesn't say
- **Community posts:** polls, questions, behind-the-scenes — drives watch-page revisit when the next video drops

**Example YouTube long-form video:**

```
Title: I Tracked 200 Hours of Deep Work. Here's What Actually Made Me Faster.

Description:
The 5 deep-work habits that doubled my output in 90 days — backed by 200 hours of timed sessions and zero productivity-bro nonsense.

Get the timer template I used: [link]
Subscribe for one tactical video every Thursday: [link]

CHAPTERS
0:00 The experiment setup
1:48 Habit 1 — One tab, one task
4:12 Habit 2 — The 90/20 rhythm
7:30 Habit 3 — Inbox-on-airplane mode
10:15 Habit 4 — Pre-decided start times
13:02 Habit 5 — End-of-day cliffhanger
15:48 Results and what didn't work

LINKS MENTIONED
- Toggl Track: [link]
- The Cal Newport book: [link]

#deepwork #productivity #focus
```

**Example YouTube Shorts caption:**

```
the 1-tab rule that saved my mornings 👇

full breakdown on the channel — link in bio

#productivity #deepwork #shorts
```

---

#### Format-Specific Notes


##### Reels, TikTok videos, YouTube Shorts
- Treat the caption as supporting copy, not the main event
- The on-screen hook (first 1-3 seconds) does the heavy lifting
- Use the caption to add a punchline, a CTA, or a search keyword the video doesn't say out loud
- For YouTube Shorts: include `#shorts` for shelf eligibility

##### Carousels (Instagram, Facebook)
- Caption can be longer because the carousel itself signals "this is worth your time"
- Hook line should hint at what slide 10 reveals — drive the swipe
- End with a save/share CTA — carousels are top performers for both signals

##### Stories (Instagram, Facebook)
- On-image text matters more than the caption
- Use polls, sliders, question stickers, and link stickers — they're the actual engagement drivers
- Captions in stories are rarely read; treat them as optional

##### Pins (Pinterest)
- Title and description are separate fields — fill both
- Use vertical (2:3 ratio) imagery for highest reach
- Rich Pins (article, product) auto-pull metadata; ensure your site supports them

##### YouTube long-form videos
- Title and description are separate fields — both matter for search
- Lead the description with the value proposition; drop **timestamps/chapters** at minute marks for watch-time and SEO
- Keep critical links above the "...more" fold (first ~150 chars)
- Pin a top comment for the primary CTA when description visibility isn't enough

##### YouTube Community posts
- Tone is closer to Facebook than Instagram — text-first, conversational
- Polls, questions, and quick context drive return visits when the next video drops
- Image attachments are optional and rarely the main event

---

### Hook

#### Hook Pattern Library


##### 1. Contrarian

**What it does:** Challenges conventional wisdom and rewards the reader for pausing.

**Examples:**
- "Stop posting every day. It's killing your engagement."
- "Everyone says you need a niche. They're wrong."
- "Cold outreach is not dead. Your cold outreach is dead."

**When it works best:** When you have a genuinely different perspective backed by experience or data. Overused without substance, it becomes noise.

---

##### 2. Question

**What it does:** Provokes curiosity and makes the reader feel personally addressed.

**Examples:**
- "What if everything you know about content strategy is wrong?"
- "Why do 90% of creators quit before they make their first dollar?"
- "Have you ever wondered why some posts go viral and yours don't?"

**When it works best:** When the question is specific, non-obvious, and directly relevant to your audience's actual fears or desires. Avoid generic questions.

---

##### 3. Story Opener

**What it does:** Pulls the reader into a narrative immediately — no setup required.

**Examples:**
- "Last Tuesday, I lost my biggest client. Best thing that ever happened to me."
- "3 years ago I was freelancing for $15/hr. Today I run a 7-figure agency."
- "I almost quit writing entirely at 90 days. Here's what changed."

**When it works best:** When you have a real, specific moment to anchor the story. Vague stories lose readers fast — details create credibility.

---

##### 4. Statistic / Data

**What it does:** Leads with a surprising number that reframes the reader's assumptions.

**Examples:**
- "82% of LinkedIn posts get zero engagement. Here's how to be in the other 18%."
- "I analyzed 500 viral threads. Here's the one pattern they all share."
- "The average reader decides in 1.7 seconds whether to keep reading."

**When it works best:** When the number is surprising, specific, and tied directly to what you're teaching. Round numbers feel fake — precise numbers feel credible.

---

##### 5. List Preview

**What it does:** Promises structured, scannable value upfront so the reader knows exactly what they're getting.

**Examples:**
- "7 things I wish I knew about building an audience before I started:"
- "5 writing habits that changed how I produce content every week:"
- "3 tools that cut my content creation time in half:"

**When it works best:** When you have genuinely useful, discrete items to share. Works especially well mid-week when readers are in "learning mode."

---

##### 6. Bold Claim

**What it does:** Makes a strong, declarative statement that demands a reaction — agreement or argument.

**Examples:**
- "Long-form content is dead. Micro-content wins in 2025."
- "The best hire I ever made cost me nothing. I promoted from within."
- "Your content strategy is the problem. Your content is fine."

**When it works best:** When you can back it up in the body. A bold claim without evidence is just noise. A bold claim with a tight proof is a high-performer.

---

##### 7. Empathy

**What it does:** Opens with the reader's pain, not your message. Makes them feel seen immediately.

**Examples:**
- "If you're struggling to stay consistent with content, this is for you."
- "Nobody talks about how hard it actually is to post when nobody's watching."
- "You're not lazy. You're just creating content nobody cares about yet."

**When it works best:** When your audience shares a specific, emotionally resonant struggle. Empathy hooks build loyalty faster than any other pattern.

---

##### 8. Before / After

**What it does:** Shows a transformation — the gap between where someone was and where they are now.

**Examples:**
- "I went from 200 to 20,000 followers in 6 months. Here's the exact strategy."
- "6 months ago: anxious about every post. Now: I write in 20 minutes and ship."
- "Before: 3 hours per post. After: 45 minutes. I changed one thing."

**When it works best:** When the transformation is real, specific, and the gap is large enough to be aspirational. Works well paired with a concrete timeframe.

---

##### 9. Confession

**What it does:** Leads with vulnerability or an admission — immediately disarms and earns trust.

**Examples:**
- "I've been lying to you about how long my posts actually take."
- "Here's something I've never shared publicly: I almost deleted this account."
- "Honest confession: most of my 'viral' posts were luck. But not all of them."

**When it works best:** When the confession is genuine and leads somewhere useful. Performative vulnerability backfires — readers can tell.

---

#### Platform-Specific Hook Guidance


##### LinkedIn
- Can be 2-3 lines before the "see more" fold — use the space
- Personal stories and data hooks perform best
- Professional but personal tone — people here are ambitious, not casual
- Avoid corporate-speak; first-person specific experience outperforms advice
- **Best patterns:** Story opener, statistic/data, before/after, empathy

##### Twitter / X
- One line, punchy, under 280 characters for the hook itself
- Curiosity and tension must land in the first sentence
- Contrarian and bold claim hooks get the most replies and quote-tweets
- No fluff — every word earns its place
- **Best patterns:** Contrarian, bold claim, question, confession

##### Threads
- Conversational, casual, human — write like you're texting a smart friend
- Relatable pain points land harder here than data
- First line should feel like the start of a real conversation
- **Best patterns:** Empathy, story opener, confession, before/after

##### Bluesky
- Authentic, clever, anti-corporate — the culture rewards wit over polish
- Users here are allergic to marketing language
- Self-aware humor and genuine takes outperform "growth hacks"
- **Best patterns:** Confession, contrarian, question, bold claim

##### Facebook
- Hook in line 1 before mobile truncation (~120 chars)
- Personal, conversational, story-led — Facebook rewards posts that feel like a friend talking
- Direct questions outperform statements; community + family + local context land hardest
- "Look what happened" and behind-the-scenes framings perform well
- **Best patterns:** Story opener, question, empathy, before/after

##### Instagram
- The hook lives in **two places**: line 1 of the caption (before "...more" at ~125 chars) **and** on-screen text on the image/Reel
- The visual is the first hook; the caption hook earns the "...more" tap
- Caption hooks must be specific — generic openers lose to the visual
- Reels: pair an on-screen hook ("3 mistakes I made") with a caption hook that promises a different angle ("the one I'm most embarrassed about ↓")
- **Best patterns:** Curiosity gap, list preview, story opener, before/after, confession

##### TikTok
- The hook is a **video hook**, not a written one — first 1-3 seconds carry it
- Caption hook is secondary, but matters for in-app SEO and as a curiosity tag
- On-screen text hook should be punchy, under 6 words, and visible without UI overlap
- The voice/audio hook in the first 2 seconds determines whether the viewer doesn't swipe
- "Wait for it," "I was not ready for what happened at 0:32," and "POV:" framings work natively
- **Best patterns:** Curiosity gap, contrarian, list preview, confession, story opener

##### Pinterest
- The hook is the **pin title** + the **image headline**, both indexed for search
- Pinterest is search-driven, not feed-driven — hooks must contain the **keyword someone would type**
- "How to," "ideas for," "best [X] for [Y]" framings match how people search
- Numbers and specifics ("15 small kitchen ideas for renters") beat vague pitches
- Avoid clickbait and contrarianism — Pinterest searchers are looking for help, not provocation
- **Best patterns:** List preview, statistic/data, before/after, how-to (a pattern variant of list preview)

##### YouTube
- The hook is **three layered surfaces**: title, thumbnail, and the first 5-8 seconds of the video
- Title and thumbnail must work together — the title sets the curiosity, the thumbnail confirms it
- **Title hooks:** lead with the primary keyword + a specific number, contrast, or curiosity gap. Avoid clickbait that the video doesn't deliver — retention drop is punished by the algorithm
- **Long-form video hooks:** restate the title in the first 5 seconds with stakes ("If you watch this you'll...") to lock in retention; the YouTube algorithm uses 30-second retention as a ranking signal
- **Shorts hooks:** same as TikTok — first 1-3 seconds, on-screen text, voice all aligned
- **Community post hooks:** like Facebook — direct question or quick context
- **Best patterns:** Statistic/data, before/after, list preview, contrarian, curiosity gap

---

#### Hook Generation Process


When a user provides a topic or idea:

1. **Identify the platform** (ask if unclear)
2. **Generate 5-7 hook variants** across different patterns from the library above
3. **Adapt each variant** to the platform's character limits, tone, and culture
4. **Label each hook** with its pattern name so the user can learn the system
5. **Mark the top pick** with a clear recommendation and one-sentence reasoning (e.g., "Recommended: this one because it leads with a specific number and targets a real pain point")

**Output format:**
```
--- Hook Variants for: [topic] | Platform: [platform] ---

1. [Pattern name]: [hook text]
2. [Pattern name]: [hook text]
3. [Pattern name]: [hook text]
4. [Pattern name]: [hook text]
5. [Pattern name]: [hook text]

★ Recommended: #[N] — [one sentence explaining why]
```

**Example full hook generation output:**

```
--- Hook Variants for: "Why most content strategies fail" | Platform: LinkedIn ---

1. Contrarian: "Your content strategy is the problem. Your content is fine."
2. Statistic: "82% of content strategies fail in the first 90 days. Here's why."
3. Question: "What if the reason your content isn't working has nothing to do with your content?"
4. Empathy: "If you've ever stared at a blank screen thinking 'what do I even post,' this is for you."
5. Before/After: "6 months ago: posting daily with no plan. Now: 3x/week with a system that actually works."
6. Bold Claim: "You don't need a content strategy. You need a content thesis."

★ Recommended: #1 — Leads with a specific reframe that challenges the reader's assumption and earns the click.
```

**Example hook A/B test log:**

```
Test #3: Educational thread on productivity
Hook A (Statistic): "I tracked every minute of my week for 30 days. The results shocked me."
Hook B (Confession): "I've been lying about how productive I am. Here's the truth."

Results (7 days):
- Hook A: 4.2% ER, 14 saves, 6 comments
- Hook B: 7.1% ER, 22 saves, 19 comments
Winner: Hook B — confession pattern drove 3x more comments on this topic
```

---

#### Hook Testing Tips


**The metrics that actually matter for hooks:**

- **Save rate** — if people save the post, the hook earned their attention AND they want to return. High saves = strong hook + valuable content.
- **Comment rate vs. like ratio** — comments signal emotional response. A hook that provokes a reaction (agreement, disagreement, curiosity) outperforms a hook that just gets passive likes.
- **Profile visits from post** — a hook that makes someone want to know *who wrote this* is doing its job.

**A/B testing approach:**
- Post two versions of the same core content with different hooks, spaced 2-3 weeks apart
- Keep the body identical; change only the first 1-2 lines
- Compare engagement rates, not raw numbers (account for follower growth over time)
- After 5-10 tests, patterns emerge — double down on what your specific audience responds to

**Quick self-check before posting:**
- Would you stop scrolling for this line if you didn't write it?
- Does it create a question in the reader's mind that the post will answer?
- Is it specific enough that it couldn't apply to anyone else's post?

---

## Writing Process

### Post

1. **Select or generate a hook** — use patterns from social-writer (contrarian, question, story opener, statistic, list preview, bold claim, empathy, before/after, confession). Match the hook pattern to the platform and content type.

2. **Draft the post body** — use the user's voice from the context file. Mirror their vocabulary, sentence rhythm, and punctuation habits. Do not impose a generic "expert" voice.

3. **Add the CTA** — make it specific to the content type:
   - Educational: "What would you add?"
   - Storytelling: "Has this happened to you?"
   - Promotional: "Link in comments / DM me [word]"
   - Engagement: open question that invites a reply
   - Personal: "Anyone else?"

4. **Format for readability** — use generous white space to make the post scannable and easy to read. Apply one of these spacing patterns:

   **Pattern A — Single-line rhythm:**
   ```
   Line 1

   Line 2

   Line 3

   Line 4
   ```

   **Pattern B — Grouped rhythm (1-2-1 or similar):**
   ```
   Line 1

   Line 2
   Line 3

   Line 4
   ```

   The key rule: **never stack more than 2-3 lines without an empty line break.** Dense paragraphs kill engagement on every platform. When in doubt, add the line break — readers scroll past walls of text.

5. **Apply platform-specific rules** — hashtags, character limits, and link placement per platform.

6. **Generate variants if requested** — offer 2-3 versions with different hooks or angles when the user wants options.

---

### Caption

1. **Identify the visual's role** — is the image/video the hook, the proof, or the punchline? The caption fills whichever role the visual doesn't.

2. **Write the hook line** — match it to platform truncation: 1-line punch for Instagram/Facebook, keyword-rich opener for Pinterest, on-brand reinforcement for TikTok. Use patterns from **social-writer** (curiosity gap, contrarian, story opener, statistic, list preview, confession, before/after).

3. **Draft the body** — match the user's voice from the context file. Reward the viewer for tapping "more" with a real payoff, not filler.

4. **Add the platform-native CTA:**
   - **Facebook:** open question, tag a friend, share your story
   - **Instagram:** "Save this for later," "Send to a friend," "Comment X for the link"
   - **TikTok:** "Follow for part 2," "Comment below," "Try this and tag me"
   - **Pinterest:** no CTA needed in the description — the pin itself is the saveable asset; the link does the work
   - **YouTube long-form:** "Subscribe for [specific value]," "Comment your [thing] below," "Watch next: [video link]"
   - **YouTube Shorts:** "Follow for part 2," "Full video on my channel," subscribe prompt — keep it to one CTA

5. **Format for readability** — break lines generously on Facebook and Instagram; keep TikTok captions tight; write Pinterest descriptions as scannable sentences with keywords distributed naturally.

6. **Apply hashtag rules per platform** (see specs above) — never copy the same hashtag set across platforms.

7. **Generate variants if requested** — 2-3 versions with different hooks, lengths, or CTAs are useful for A/B testing.

---

## Voice Matching

### Post

Pull from the user's example posts in the context file to match:

- **Vocabulary** — do they use "I" or "we"? Formal or casual contractions? Technical terms or plain language?
- **Sentence length** — short punchy sentences or longer flowing ones?
- **Punctuation habits** — em dashes, ellipses, all-lowercase, no Oxford comma?
- **Emotional register** — motivational, analytical, dry, warm, direct?
- **Structural patterns** — do they always end with a question? Use numbered lists? Avoid bullet points?

If the context file has example posts, open with: "I'll match the style from your examples."

---

### Caption

Pull from example captions in the context file to match:

- **Vocabulary** — first-person, plural, brand voice, casual contractions
- **Punctuation habits** — em dashes, ellipses, all-lowercase, sentence fragments
- **Emoji habits** — none, sparing, expressive, decorative — match exactly
- **Sentence rhythm** — short and punchy vs. flowing and conversational
- **Emotional register** — playful, authoritative, vulnerable, dry, warm

If the user hasn't provided examples, ask: "Want me to mirror a specific caption you've written before, or draft in a default voice for this platform?"

---

## Publishing with BlackTwist

### Post

When the BlackTwist MCP tools are available, offer to publish or schedule the post directly:

> "Want me to schedule this? I can queue it for your next available slot or pick a specific time."

Use `create_post` to publish. Pass the post body, platform, and scheduling time if provided.

When MCP tools are not available, output the post as formatted plain text ready to copy-paste, with a note about any link-in-comments action required.

---

### Thread

When BlackTwist MCP tools are available, offer to publish or schedule the thread directly:

> "Want me to schedule this thread? I can queue it for your next available slot or set a specific time."

Use `create_post` to publish the thread. Pass the full thread body, target platform, and scheduling time if provided.

When MCP tools are not available, output the thread as numbered plain text formatted for copy-paste, with platform-specific notes (e.g., "Post this as a self-reply chain on X" or "Publish as separate posts on LinkedIn").

---

### Caption

When the BlackTwist MCP tools are available, offer to publish or schedule the caption directly with the visual:

> "Want me to schedule this for [platform]? I can queue it for your next available slot or pick a specific time."

Use `create_post` to publish; pass the caption, platform, and asset reference. Confirm visual platform support in the BlackTwist registry before promising scheduling.

When MCP tools are not available, output the caption as formatted plain text ready to copy-paste, and note any platform-specific actions required (e.g., "Add this to the Pinterest pin description field," "Paste hashtags into the first comment on Instagram if you prefer them off-caption," "Update your link in bio before publishing").

---

## Pre-Publish Checklist

### Post

Before delivering the final post, verify:

- [ ] **Hook is strong** — would you stop scrolling for this line?
- [ ] **Voice is consistent** — does it sound like the user, not a generic expert?
- [ ] **CTA is clear** — does the reader know exactly what to do or think next?
- [ ] **Length is platform-appropriate** — within spec for the target platform
- [ ] **No links in the LinkedIn or Instagram body** — LinkedIn link goes in the first comment; Instagram link goes in bio
- [ ] **Hashtag count is correct** — 3-5 LinkedIn, 0-2 X, 0-1 Threads, 0 Bluesky, 1-3 Facebook, 3-10 Instagram, 3-5 TikTok, 0 Pinterest, ≤3 YouTube
- [ ] **YouTube has chapters** when a long-form video runs over ~3 minutes
- [ ] **Pinterest title and description** are both filled, keyword-led, and link is set in the dedicated field
- [ ] **White space is readable** — empty line after every 1-2 lines; no dense text blocks

---

### Thread

Before delivering the final thread, verify:

- [ ] **Hook stands alone** — would this first post perform without the thread?
- [ ] **Hook is short and specific** — first post is one or two lines, names a specific number, pain, or claim
- [ ] **First post was written using social-writer** — skill was invoked to generate variants, not drafted freehand
- [ ] **One idea per post** — no post tries to do two jobs
- [ ] **Transitions are present** — each post flows into the next
- [ ] **Posts are numbered** — on Twitter/X, every post has its number; on visual platforms, "Part X" is in both on-screen text and the caption
- [ ] **Closer has a CTA** — the reader knows exactly what to do after finishing
- [ ] **Length matches platform** — 280 chars on X, longer on LinkedIn, conversational on Threads, on-screen + caption combo for Reels/TikTok/Shorts
- [ ] **Visual-platform parts stand alone** — each Reel, TikTok, or Short has its own hook and payoff; you cannot assume viewers saw Part 1
- [ ] **Series is discoverable** — Part 1 pinned, consistent thumbnails/hashtag, playlist or board configured for YouTube/Pinterest
- [ ] **Voice is consistent** — sounds like the user, not a generic expert
- [ ] **White space is readable** — empty line after every 1-2 lines within each post; no dense text blocks

---

### Caption

Before delivering the final caption, verify:

- [ ] **Hook earns the tap** — would a viewer tap "more" or keep watching after line 1?
- [ ] **Caption supports the visual** — adds meaning, doesn't just describe what's already shown
- [ ] **Voice matches** — sounds like the user, not a generic brand
- [ ] **CTA is platform-native** — saves/shares for Instagram, comments for TikTok, search keywords for Pinterest, questions for Facebook, subscribe + watch-next for YouTube
- [ ] **Length is platform-appropriate** — Facebook 40-500, Instagram up to 2200, TikTok under 150 typically, Pinterest title ≤100 + description ≤500, YouTube title 60-70 + description up to 5000
- [ ] **Hashtag rules respected** — 1-3 Facebook, 3-10 Instagram, 3-5 TikTok, **none on Pinterest**, ≤3 on YouTube (include `#shorts` for Shorts)
- [ ] **Links in the right place** — Pinterest in the link field, Instagram in bio, TikTok in bio, Facebook can use body, YouTube above the description fold or pinned comment
- [ ] **YouTube has chapters** when the video is over ~3 minutes
- [ ] **Alt text drafted for Instagram** when accessibility is in scope
- [ ] **Pinterest copy is keyword-led**, not lifestyle prose

---

## Boundaries

### Post

- Does not analyze post performance or metrics — see **social-analyzer** for analytics
- Does not define content strategy or decide what to post — see **content-strategy-sms** for planning
- Does not execute code or access external APIs unless BlackTwist MCP is connected
- Does not produce visual design or images — output is text copy only, ready to paste

### Thread

- Does not analyze post performance or metrics — see **social-analyzer** for analytics
- Does not define content strategy or decide what to post — see **content-strategy-sms** for planning
- Does not execute code or access external APIs unless BlackTwist MCP is connected
- Does not produce visual design or images — output is text copy for each thread post only

### Carousel

- Does not produce visual design, images, or PDF files — output is **text content only** for each slide
- Does not analyze post performance or metrics — see **social-analyzer** for analytics
- Does not execute code or access external APIs unless BlackTwist MCP is connected
- Does not handle scheduling or calendar planning — see **content-calendar-sms** for posting schedules

### Caption

- Does not produce visual design, image edits, video edits, or thumbnails — output is text copy only
- Does not analyze caption performance — see **social-analyzer** for analytics
- Does not define what to post or when — see **content-strategy-sms** and **content-calendar-sms**

### Hook

- Does not analyze post performance or metrics — see **social-analyzer** for analytics
- Does not define content strategy or pillars — see **content-strategy-sms** for strategic planning
- Does not provide platform algorithm tactics — see **platform-strategy-sms** for platform-specific guidance
- Does not execute code or access external APIs unless BlackTwist MCP is connected
- Does not generate visual content or images — output is text-based hook copy only

## Related Skills

- **social-media-context-sms** — capture voice, pillars, and platform preferences before writing
- **platform-strategy-sms** — decide which platform to prioritize before writing
- **content-repurposer-sms** — adapt a finished post across multiple platforms
