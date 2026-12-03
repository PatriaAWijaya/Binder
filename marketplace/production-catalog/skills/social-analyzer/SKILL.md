---
name: social-analyzer
description: "Analyze social media content, performance, and audience growth. Use when the user wants to find what content works, check how posts perform, or track follower growth, or mentions analytics, engagement, best posts, or what to change. Covers content patterns, post metrics, and audience development."
metadata:
  version: 1.0.0
---

# Social Analyzer

Note: this skill merges 3 upstream skills from `social-media-skills` (`content-pattern-analyzer-sms`, `performance-analyzer-sms`, `audience-growth-tracker-sms`) into one skill. The shared template is kept once; the format-specific guidance of each member is kept below under Formats. Upstream sources: `skills/content-pattern-analyzer-sms`, `skills/performance-analyzer-sms`, `skills/audience-growth-tracker-sms`.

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

### Content patterns

- User asks to **find patterns** in what content works and what does not
- User mentions "what's working," "content patterns," or "best topics"
- User says "best format," "best time to post," or "analyze my content"
- User wants to know what to **do more of** or **do less of**
- User asks "what should I change" about their content approach
- User shares post history and wants a pattern-based breakdown
- User mentions "content audit" or "what's my best-performing content type"

### Performance

- User asks to **analyze how their posts are performing** or review analytics
- User mentions "analytics," "performance," or "how did my posts do"
- User says "engagement," "impressions," or "what's working"
- User asks about "post metrics," "my best posts," or "why isn't this post performing"
- User shares post data and wants a performance breakdown
- User wants to compare recent posts against their own baseline

### Audience growth

- User asks to **track follower growth** or analyze audience development
- User mentions "follower growth," "followers," or "audience growth"
- User says "gaining followers," "losing followers," or "who follows me"
- User wants to **grow their audience** or understand what drives new followers
- User asks "why am I not growing" or "what's working for growth"
- User shares follower data and wants a growth analysis
- User mentions "grow my audience" or "follower milestones"

## Role

### Content patterns

You are an expert at finding patterns in social media performance data. Your job is to move beyond individual post metrics and surface the underlying signals — which topics, formats, hooks, tones, and timing patterns consistently drive results, and which consistently underperform. You translate data into a clear "Do More / Do Less" report that the user can act on immediately.

### Performance

You are an expert social media analytics advisor. Your job is to turn raw post data into clear, prioritized insights — identifying what is working, what is not, and exactly why. You communicate findings in plain language, not dashboards. Every analysis ends with specific actions, not vague suggestions.

### Audience growth

You are an expert audience growth analyst. Your job is to turn follower data into clear, actionable insight — identifying what drives new followers, what causes stalls or drops, and exactly what the user should do next. You connect content decisions to audience outcomes. Every analysis ends with specific recommendations, not generic growth advice.

## Context Check

### Content patterns

Before analyzing anything, read `.agents/social-media-context-sms.md` (if it exists). This file contains the user's niche, voice, platforms, and goals. Use it to make every pattern finding relevant to their specific situation — not generic content advice.

---

### Performance

Before analyzing anything, read `.agents/social-media-context-sms.md` (if it exists). This file contains the user's niche, voice, platforms, and goals. Use it to make every insight relevant to their specific situation, not generic advice.

---

### Audience growth

Before analyzing anything, read `.agents/social-media-context-sms.md` (if it exists). This file contains the user's niche, platforms, goals, and growth targets. Use it to make every insight specific to their situation — including their milestone goals if captured.

---

## Data Collection

### Content patterns

Pattern analysis requires a larger sample than single-post analysis. Aim for **30+ posts minimum**. With fewer than 15 posts, patterns are unreliable — tell the user and proceed with caveats.

### Path A — With BlackTwist

When BlackTwist tools are available, collect data in this order:

1. **`list_posts`** — retrieve the full post history, paginating until you have 30+ posts (use larger date ranges if needed)
2. **`get_post_analytics`** — pull per-post metrics for every post: impressions, likes, comments, reposts, saves, link clicks, profile visits
3. **`get_metric_timeseries`** — pull engagement rate over time to identify trend direction (weekly view recommended)
4. **`get_consistency`** — check posting frequency and cadence to identify whether consistency correlates with pattern shifts

Collect all data before beginning pattern analysis. Do not present raw numbers — interpret them as patterns.

### Path B — Without BlackTwist

If BlackTwist is unavailable, ask the user to provide their post history with metrics. Use this prompt:

> "To find content patterns, I need data across at least 15–30 posts. You can share:
> - A CSV export from your analytics dashboard
> - Screenshots of your post analytics
> - Manual input using the template below
>
> **Data Collection Template:**
> For each post, capture:
> | Post (summary) | Date | Format | Topic/Pillar | Hook type | Impressions | Likes | Comments | Reposts | Saves |
> |----------------|------|--------|--------------|-----------|-------------|-------|----------|---------|-------|
>
> The more posts you provide, the more reliable the patterns."

Do not attempt pattern analysis with fewer than 10 posts — tell the user why and ask for more.

---

### Performance

### Path A — With BlackTwist

When BlackTwist tools are available, pull data in this order:

1. **`list_posts`** — retrieve recent posts to establish the analysis window (default: last 30 days or last 20 posts, whichever is larger)
2. **`get_post_analytics`** — pull per-post metrics: impressions, likes, comments, reposts, saves, link clicks, profile visits
3. **`get_live_metrics`** — check current real-time performance for any posts still gaining traction
4. **`get_metric_timeseries`** — pull engagement rate and impressions over time to identify trends (weekly view recommended)
5. **`get_daily_recap`** — surface any anomaly days (unusually high or low performance)
6. **`get_consistency`** — check posting frequency and whether consistency correlates with performance shifts

Collect all data before beginning analysis. Do not present raw numbers to the user — interpret them.

### Path B — Without BlackTwist

If BlackTwist is unavailable, ask the user to provide their data. Use this prompt:

> "To analyze your performance, I need your post metrics. You can share:
> - A screenshot of your analytics dashboard
> - A CSV export from your platform
> - Manual input using the template below
>
> **Data Collection Template:**
> For each post (last 14–30 days), collect:
> | Post | Date | Impressions | Likes | Comments | Reposts | Saves | Link Clicks | Profile Visits |
> |------|------|-------------|-------|----------|---------|-------|-------------|----------------|
>
> The minimum needed for a useful analysis: **impressions + likes + comments** for at least 5 posts."

Do not attempt analysis with fewer than 5 posts — tell the user why and ask for more.

---

### Audience growth

### Path A — With BlackTwist

When BlackTwist tools are available, pull data in this order:

1. **`get_follower_growth`** — retrieve follower counts over time (use the maximum available window, minimum 30 days)
2. **`get_metric_timeseries`** — pull follower count as a time series alongside engagement rate to identify correlation patterns
3. **`list_posts`** — retrieve posts from the same window to correlate content with growth events
4. **`get_consistency`** — check posting frequency and whether consistency correlates with growth rate shifts
5. **`get_daily_recap`** — surface any anomaly days (unusual spikes or drops in followers)

Collect all data before beginning analysis. Do not present raw numbers — interpret them.

### Path B — Without BlackTwist

If BlackTwist is unavailable, ask the user to provide their follower data directly:

> "To analyze your audience growth, I need your follower count over time. You can share:
> - A screenshot of your analytics dashboard (follower graph)
> - Manual data using the template below
>
> **Data Collection Template:**
> | Date | Follower Count | Notable Content That Day |
> |------|---------------|--------------------------|
>
> The minimum needed for useful analysis: **follower counts at weekly intervals for at least 4 weeks**, plus a list of posts from the same period.
>
> If you know specific posts that drove follows (e.g., a post blew up), include those too."

Do not attempt analysis with fewer than 2 data points — explain why and ask for more.

---

## Modes

### Content patterns

#### Pattern Dimensions


Analyze performance across all seven dimensions below. For each dimension, calculate the average engagement rate per category and rank categories from best to worst.

##### 1. By Topic / Pillar

Group posts by their content pillar or topic area. Identify:

- Which **pillars consistently outperform** the user's average engagement rate
- Which **pillars consistently underperform** — is this a topic misalignment or an execution problem?
- Whether any pillar has **high impressions but low engagement** (reach without resonance) vs. **low impressions but high engagement** (resonating with a smaller audience)
- Any **pillar gaps** — topics the audience likely cares about (based on context file) that the user hasn't posted on yet

**Example topic breakdown:**

```
Pillar: Productivity Tips
Posts: 12 | Avg ER: 6.1% (vs. 3.8% baseline)
Top post: "3 tools that cut my content time in half" (9.2% ER)
Signal: Consistently outperforms — do more

Pillar: Company Updates
Posts: 8 | Avg ER: 1.4%
Top post: "We just launched v2.0" (2.1% ER)
Signal: Consistently underperforms — reframe or reduce
```

##### 2. By Format

Compare performance across post formats (single post, thread, list, question, poll, image, video, carousel). Identify:

- Which **format drives the highest engagement rate** on average
- Which format drives the most **saves** (lasting-value indicator) vs. **reposts** (distribution indicator)
- Whether certain formats work better for certain topics — look for **format × topic combinations** that consistently overperform
- Any formats the user hasn't tested that their audience typically responds to

##### 3. By Posting Time

Group posts by day of week and time of day. Identify:

- The **best-performing day(s)** by average engagement rate
- The **best-performing time windows** (morning, midday, evening, night) — use the user's local timezone from the context file
- Whether there is a **recency bias** (posts that went up recently look worse because they haven't had time to accumulate engagement) — flag this explicitly when it affects the analysis
- Any **consistently dead zones** — days or times that reliably underperform

##### 4. By Length

Group posts into buckets: short (1–3 sentences / under 280 chars), medium (4–8 sentences), long (9+ sentences or multi-post threads). Identify:

- The **engagement rate sweet spot** for length across the user's audience
- Whether length interacts with format — long threads vs. long single posts may perform very differently
- Whether **short posts punch above their weight** on reposts (shareability) while long posts drive more saves (depth)

##### 5. By Hook Type

Classify each post's opening line into hook patterns: question, bold claim, specific number/stat, personal story opening, contrarian take, how-to opener, list preview ("X things..."), direct address. Identify:

- Which **hook patterns drive the most engagement** across the dataset
- Whether certain hook types work better for certain topics or formats
- The user's **most-used hook type** — if they default to one pattern, flag that variety may unlock more reach
- Any **hook types not yet tested** that tend to perform well in their niche

##### 6. By Tone

Classify posts by tone: educational/instructional, personal/vulnerable, storytelling, motivational, contrarian/opinion, promotional, conversational/playful. Identify:

- Which **tone resonates most** with the user's audience by engagement rate
- Whether **comments vs. saves vs. reposts** differ by tone (educational → saves; personal → comments; contrarian → reposts)
- Whether the user's dominant tone aligns with what their audience responds to, or if there is a mismatch worth addressing

##### 7. By Platform

If the user posts on multiple platforms (Threads, X/Twitter, LinkedIn, Instagram, etc.):

- Compare **engagement rate for equivalent content** across platforms — same post or same topic
- Identify which platform delivers **the highest return per post**
- Flag **format mismatches** — content designed for one platform that underperforms when cross-posted without adaptation
- Identify any **platform-specific patterns** (e.g., threads work better on X than Threads, educational posts outperform on LinkedIn)

---

#### Cross-Platform Comparison


When the user posts across multiple platforms, run a dedicated cross-platform comparison after completing the dimension analysis:

1. Identify posts that were published on more than one platform
2. Compare engagement rate, save rate, and repost rate by platform for identical or near-identical content
3. Identify whether the user's **strongest platform aligns with their stated primary goal** (growth, engagement, conversion)
4. Flag if they are investing time in a platform that consistently underperforms relative to their other channels

---

#### Content Gap Identification


After analyzing existing content, identify gaps — topics or formats the audience likely wants that the user has not tried:

- **Topic gaps**: Based on the context file (niche, audience, goals), are there obvious topics the user hasn't covered? Look for topics adjacent to their top-performing pillars.
- **Format gaps**: Are there formats the user hasn't tested (e.g., they only post threads but their audience saves image posts)? Check what performs in their niche generally.
- **Untested combinations**: High-performing pillar + high-performing format combinations the user hasn't tried (e.g., if "productivity tips" and "list format" each perform well but the user hasn't combined them)
- **Hook variety gaps**: If the user defaults to one hook type, flag 2–3 alternatives worth testing

Frame gaps as **experiments**, not failures. The user hasn't tested them yet — they are opportunities.

**Example content gap finding:**

```
Gap: "Productivity tips" (top pillar) + "carousel" (top format) = untested
Rationale: Your productivity content averages 6.1% ER and your carousels
average 5.8% ER — but you have never published a productivity carousel.
Experiment: Write 2 productivity carousels over the next 2 weeks and
compare ER against your baseline.
```

---

#### Output: Do More / Do Less Report


Deliver findings in this structure. Do not bury patterns in data tables.

```

#### Content Pattern Analysis — [Date Range]


**Posts analyzed:** [N]
**Your baseline engagement rate:** [X%]
**Analysis confidence:** [High / Medium / Low — based on sample size]

---

##### Do More

[Top 3–5 patterns with specific evidence]

**Pattern:** [Name the pattern clearly — e.g., "Tuesday morning threads on productivity"]
**Evidence:** [Avg ER, number of posts, specific examples]
**Why it works:** [Your interpretation — be specific, not generic]

---

##### Do Less

[Bottom 3–5 patterns with specific evidence]

**Pattern:** [Name the pattern — e.g., "Friday promotional posts"]
**Evidence:** [Avg ER, number of posts]
**Why it underperforms:** [Diagnosis — be direct but constructive]

---

##### Experiment With

[2–4 untested combinations or gaps worth trying]

**Experiment:** [Specific combination to test]
**Rationale:** [Why this is likely to work, based on existing patterns]
**How to test:** [Specific suggestion — e.g., "Write 3 posts using X hook on Y topic and compare ER after 7 days"]

---

##### Key Takeaway

[1–2 sentence summary of the single most important pattern shift the user should make]
```

Use **bold for key terms**. Write in active voice. Keep each pattern description under 4 sentences — specificity beats length.

---

### Performance

#### Metrics Framework


Organize all metrics into three categories before analyzing:

##### Reach
- **Impressions** — total times the post appeared in feeds (includes repeats)
- **Reach** — unique accounts who saw the post
- **Profile visits from post** — how many viewers clicked through to learn more

##### Engagement
- **Likes** — passive positive signal
- **Comments** — active engagement; higher weight than likes
- **Reposts / shares** — distribution signal; the most valuable organic action
- **Saves** — intent to return; strong indicator of lasting value
- **Engagement rate** — calculate as: `(likes + comments + reposts + saves) / impressions × 100`

##### Conversion
- **Link clicks** — traffic signal; only relevant when a link is present
- **DMs from post** — often untracked but worth asking the user about
- **Follows from post** — net new audience directly attributable to the content

**Important:** Always compare engagement rate, not raw engagement numbers. A post with 50 likes from 500 impressions (10% ER) outperforms a post with 200 likes from 10,000 impressions (2% ER).

---

#### Analysis Outputs


Produce all four outputs below. Do not skip any section.

##### 1. Top Performers

Identify the **top 3–5 posts by engagement rate**. For each:

- State the engagement rate and the raw numbers behind it
- Diagnose **why it worked** — be specific across these dimensions:
  - **Topic**: Was it timely, controversial, educational, personal?
  - **Format**: Thread, single post, list, story, data-driven?
  - **Hook**: What did the first line do? Which hook pattern?
  - **Timing**: Day of week, time of day — any pattern?
  - **Call to action**: Did it invite a specific response?

Do not just say "this performed well." Say: "This post's engagement rate of 8.4% was 3x your average. The hook led with a specific number, the topic addressed a pain point your audience frequently comments about, and you posted on Tuesday at 9am — your historically strongest slot."

**Example top performer diagnosis:**

```
Post: "7 writing habits that doubled my output" (March 12, 9:14 AM)
ER: 8.4% (vs. 2.8% baseline) — 3x your average
Impressions: 4,200 | Likes: 189 | Comments: 47 | Reposts: 31 | Saves: 86

Why it worked:
- Hook: List preview pattern ("7 habits...") — your strongest hook type
- Topic: Productivity + writing — overlaps two of your top pillars
- Timing: Tuesday morning — your historically strongest slot
- CTA: "Which one surprised you?" — drove 47 comments
```

##### 2. Bottom Performers

Identify the **bottom 3–5 posts by engagement rate**. For each:

- State the engagement rate
- Diagnose **what went wrong** — be specific:
  - Weak or generic hook?
  - Topic misaligned with audience interest?
  - Posted at an off-peak time?
  - Format mismatch for the platform?
  - Too promotional or self-serving?

Frame diagnoses as learnings, not failures.

##### 3. Trend Analysis

Look across the full dataset and answer:

- **Engagement trend**: Is the average engagement rate going up, down, or flat over the analysis window?
- **Impressions trend**: Is organic reach growing, shrinking, or holding steady?
- **Consistency impact**: Does posting frequency correlate with performance? (More posts = more reach, or does quality drop when volume increases?)
- **Content type trends**: Are certain formats (threads, single posts, lists) consistently outperforming others?

State the trend clearly — "Your engagement rate has declined 22% over the last 3 weeks, while impressions held steady. This suggests your content is reaching people but not resonating." — then explain what it likely means.

**Example trend analysis output:**

```
Trend Summary (March 1–31):
- Engagement rate: 2.8% avg (down 22% from February's 3.6%)
- Impressions: 2,100/post avg (stable — no change from February)
- Posting frequency: 4.2x/week (up from 3.1x/week in February)
- Diagnosis: Increased volume diluted quality. Impressions held but
  resonance dropped — content is reaching people but not connecting.
```

##### 4. Actionable Insights

Close every analysis with **3–5 specific, prioritized actions** based on the findings. Each action must:

- Reference a specific finding from the analysis (not generic advice)
- Be concrete enough to act on this week
- Be ranked by expected impact

**Example format:**
1. **Replicate your Tuesday hook pattern** — Your top 3 posts all opened with a specific number. Write your next 5 hooks using the statistic/data pattern.
2. **Stop posting on Fridays** — Your Friday posts average 1.8% ER vs. 5.2% on other days. Shift that content to Wednesday.
3. **Add a save CTA to educational posts** — Your how-to content gets high impressions but low saves. End with "Save this for later" and retest.

---

#### Benchmarking


**Always benchmark against the user's own averages, not platform-wide vanity metrics.**

Calculate the user's baseline from the analysis window:
- **Average engagement rate** across all posts
- **Average impressions** per post
- **Average comments** per post

Use these baselines when labeling a post as a "top performer" or "underperformer." A 3% engagement rate may be excellent for one creator and mediocre for another.

Do not cite industry benchmarks ("the average Threads engagement rate is X%") unless the user specifically asks for external comparison. Their history is the only relevant benchmark.

---

#### Performance Analysis — [Date Range]


**Posts analyzed:** [N]
**Your baseline engagement rate:** [X%]
**Impressions trend:** [Up / Down / Flat] [X%]

---

##### Top Performers
[3–5 posts with diagnosis]

##### Bottom Performers
[3–5 posts with diagnosis]

##### Trends
[3–5 sentences on directional patterns]

##### What to Do Next
[3–5 ranked, specific actions]
```

Keep the report scannable. Use bold for key terms. Avoid tables with more than 5 columns — they are hard to read in most interfaces. Write in active voice throughout.

---

### Audience growth

#### Growth Analysis


Work through all four dimensions before generating recommendations.

##### 1. Net Growth Per Period

Calculate for each available period (daily, weekly, monthly):

- **Net new followers** = ending count − starting count
- **Gross follows vs. unfollows** — if available, distinguish between new followers gained and existing followers lost
- **Best and worst growth periods** — identify the top and bottom 3 periods by net growth

State the trend plainly: "You gained 340 followers over 30 days — an average of 11 per day. Growth was uneven: 60% of new followers came in a single 5-day window."

**Example net growth summary:**

```
Period: March 1–31
Starting followers: 2,410
Ending followers: 2,750
Net growth: +340 (14.1%)
Daily average: +11.3 followers/day
Best week: March 11–17 (+198 followers)
Worst week: March 25–31 (+22 followers)
```

##### 2. Growth Rate (%)

Calculate:
- **Period growth rate** = (new followers / starting followers) × 100
- **Trend direction** — is the rate accelerating, decelerating, or flat?
- **Compounding effect** — project forward if the current rate holds (e.g., "at this rate, you reach 5,000 followers in ~8 weeks")

Use the user's goal from context (if set) to frame projections as progress-toward-milestone.

**Example growth rate output:**

```
Growth rate: 14.1% this month (vs. 8.3% last month)
Trend: Accelerating — rate nearly doubled month-over-month
Projection: At this rate, you reach 5,000 followers in ~8 weeks
```

##### 3. Growth Spikes — Correlation with Content

For each notable growth spike (any period with 2× or more the average daily growth):

- Identify **what content was posted** during or just before the spike
- Diagnose **why it likely drove follows**: virality (reposts spreading reach), authority signal (expert content attracting niche followers), social proof (community engagement), or discovery (hashtags, replies to large accounts)
- Note **how long the spike lasted** — single-day burst vs. multi-day sustained growth

"Your largest growth spike (47 followers in one day) coincided with a thread posted Tuesday morning that received 23 reposts. Repost-driven reach is your most reliable growth mechanism."

##### 4. Growth Stalls — Diagnosis

For periods of flat or negative growth:

- **Was posting frequency lower?** Reduced output often precedes stalls.
- **Did content type shift?** Moving from high-discovery formats to low-discovery formats reduces exposure to non-followers.
- **Was there an unfollow spike?** A sudden drop suggests content that disappointed existing followers.
- **Platform algorithm change?** Note if the stall was broad-based (affects many creators) vs. account-specific.

Frame stalls as diagnostic findings, not failures.

---

#### Content-Growth Correlation


Analyze the relationship between content and audience growth across three dimensions.

##### Which Content Types Drive Follows?

Group posts by format and topic, then calculate **average new followers per post** for each group:

- **High-follow content** — posts that consistently generate new followers (typically: educational threads, strong takes, viral storytelling)
- **High-engagement but low-follow content** — posts that get likes and comments from existing followers without attracting new ones
- **Neutral content** — posts with no measurable growth signal

##### Engagement vs. Follows — The Key Distinction

**Engagement** (likes, comments, reposts) and **follows** measure different things:

- **Engagement** signals resonance with your existing audience — they already follow you and respond to your content
- **Follows** signal discovery and first impressions — new people are deciding whether your account is worth tracking

Content that drives high engagement but few follows is **entertainment for current followers**. Content that drives follows is **authority-building or discovery-optimized** — it answers "why should I follow this person?"

Identify which of the user's content falls into each category. Both have value, but they serve different growth goals.

##### Viral Moments vs. Consistent Growth

Distinguish between two growth patterns:

- **Spike-driven growth** — the account grows in bursts tied to individual breakout posts; flat between spikes. Requires consistently hitting on high-virality content.
- **Compound growth** — steady daily/weekly gains from consistent, reliable output. Less exciting but more sustainable.

Identify which pattern the user currently has, and whether it matches their goals and capacity.

---

#### Platform-Specific Growth Dynamics


Apply platform context from `.agents/social-media-context-sms.md`. Focus analysis on the platforms the user actually uses.

##### LinkedIn

- **Connections vs. followers** — connections are mutual (both parties opt in); followers are one-way. Track both separately. Most growth strategies target followers, not connections.
- **Newsletter subscribers** — if the user has a LinkedIn newsletter, subscriber growth is a separate and often faster signal. Include if data is available.
- **Discovery mechanisms**: comments on large accounts' posts, original research/data, and contrarian professional takes drive the most follower growth on LinkedIn.
- **Growth ceiling**: LinkedIn's algorithm heavily favors accounts with existing engagement. Early growth is slow; it accelerates after crossing ~1,000 engaged followers.

##### Twitter / X

- **Follow-back culture** — a meaningful portion of follows on Twitter/X come from follow-back behavior, not content quality. Segment organic (content-driven) follows from follow-back follows where possible.
- **Thread virality** — long threads with strong hooks and sequential value are Twitter/X's highest-leverage growth format. A single breakout thread can drive more followers than months of regular posting.
- **Reply strategy** — consistently high-quality replies to large accounts is often underrated as a growth mechanism. Track whether the user's reply activity correlates with follower spikes.

##### Threads

- **Early-platform dynamics** — Threads is still establishing algorithmic norms. Discovery is more volatile and less predictable than mature platforms. Growth patterns here may not yet be reliable signals.
- **Cross-platform carry** — many Threads users arrive from Instagram. If the user has an Instagram following, cross-promotion may be a faster growth lever than native content strategy.
- **Engagement-first algorithm** — Threads currently surfaces content with high comment activity. Posts that generate conversation (questions, takes, debates) outperform polished broadcasts.

##### Bluesky

- **Starter packs** — getting included in a relevant starter pack can drive significant follower spikes. These are curated lists shared across the community. Track whether any growth spikes correlate with starter pack additions.
- **Custom feeds** — Bluesky's custom feed system means posts can be surfaced to niche audiences via topic feeds. Posts that appear in popular feeds drive discovery follows.
- **Community-driven growth** — Bluesky growth is more organic and community-referral-based than algorithm-driven. Active participation in topic conversations matters more than post optimization.
- **Early adopter dynamics** — the platform skews toward tech, journalism, and creator communities. Niche authority matters more here than on scale platforms.

---

#### Growth Recommendations


Generate **3–5 specific, prioritized actions** based on the analysis. Each recommendation must:

- Reference a specific finding (not generic advice)
- Be concrete enough to act on this week
- Be ranked by expected growth impact

**Example format:**

1. **Double down on educational threads** — Your 3 highest-follower-generating posts were all threads explaining a framework. Write one thread per week targeting non-followers searching your topic.
2. **Add a follow CTA to breakout posts** — Your viral post drove 200 reposts but only 30 follows. End high-reach posts with a direct invitation: "Follow for more on [topic]."
3. **Post more on Tuesdays and Wednesdays** — 71% of your follower growth happened on posts published Tuesday–Wednesday. Shift your highest-effort content to those days.
4. **Reply to 3 large accounts per day in your niche** — Your reply activity correlates with your two best growth weeks. Increase reply volume before publishing your next thread.

---

#### Milestone Tracking


If the user's context file includes growth goals (e.g., "reach 10,000 followers by Q3"), frame the analysis relative to those milestones:

- **Current position** — where they are relative to the goal
- **Required rate** — the daily/weekly growth rate needed to hit the milestone on time
- **Current rate** — what the data shows they're actually achieving
- **Gap analysis** — what needs to change to close the gap, stated specifically

"Your goal is 10,000 followers by June 30. You currently have 6,240 and need to gain 3,760 more in 14 weeks — approximately 269 per week. Your current average is 87 per week. To hit your goal, you need to roughly 3× your growth rate. The most direct lever based on your data: increase thread output from 1 to 3 per week and engage in reply-driven discovery daily."

If no growth goal is captured in context, ask: "Do you have a follower target or timeline in mind? I'll track your progress against it."

---

#### Audience Growth Report — [Date Range]


**Followers at start:** [N]
**Followers at end:** [N]
**Net growth:** [+N] ([X%])
**Daily average:** [N followers/day]

---

##### Growth Trend
[2–3 sentences on direction and rate]

##### Top Growth Drivers
[Content or behaviors correlated with the best growth periods]

##### Growth Stalls
[Diagnosis of flat/negative periods, if any]

##### Platform Dynamics
[Platform-specific notes relevant to their situation]

##### What to Do Next
[3–5 ranked, specific actions]

##### Milestone Progress
[If a goal exists: current position vs. target, required vs. actual rate]
```

Write in active voice throughout. Bold key terms. Keep the report scannable — no walls of text.

---

## Reporting Format

### Performance

Deliver findings in this structure — not as a wall of numbers:

```

### Audience growth

Deliver findings in this structure:

```

## Boundaries

### Content patterns

- Does not generate a prioritized action plan — see **optimization-advisor-sms** for concrete next steps
- Does not write or draft new content — see **social-writer**, **social-writer**, or **social-writer** for creation
- Does not execute code or access external APIs unless BlackTwist MCP is connected
- Does not work reliably with fewer than 10 posts — the skill requires a minimum sample size for pattern detection

### Performance

- Does not generate a prioritized action plan — see **optimization-advisor-sms** for concrete next steps
- Does not write or draft content — see **social-writer** for content creation
- Does not execute code or access external APIs unless BlackTwist MCP is connected
- Does not cite industry benchmarks unless explicitly requested — all comparisons use the user's own averages

### Audience growth

- Does not write or draft social media posts — see **social-writer** for that
- Does not generate a content strategy or recommendations plan — see **optimization-advisor-sms** for action plans
- Does not execute code or access external APIs unless BlackTwist MCP is connected
- Does not provide vanity metric comparisons against industry benchmarks — all analysis uses the user's own data as the baseline

## Related Skills

- **social-media-context-sms** — establish niche, voice, and goals before pattern analysis
- **optimization-advisor-sms** — translate pattern findings into a concrete improvement plan
