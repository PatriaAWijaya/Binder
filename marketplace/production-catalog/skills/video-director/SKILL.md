---
name: video-director
description: 'Use whenever the user asks you to make, plan or produce a whole video - a launch teaser, promo, explainer, trailer, social clip or short film - from an idea, a brief, a changelog or data. Start here before animating anything; brief_gate.py fixes length, aspect and voice-over budget, then it runs beat board, code animatic, optional AI shots and conform to a finished MP4.'
argument-hint: "[brief.json | one-sentence goal]"
context: fork
license: MIT
metadata:
  version: 1.0.0
  build_pattern: "Previz-to-final pipeline: deterministic brief gate, beat timing, seekable HTML animatic rendered frame-exact with Playwright, ffmpeg conform with loudness QC. Generation MCPs are optional and only touch shots the user approved and paid for."
  distinct_from: "demo-video (screenshots to product walkthrough); video-content-strategist (channel strategy, hooks, SEO); cinematic-shot-prompting (camera prompts for one generated clip)"
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined
further down as a section with the same name — read that section when the text
says to read the file. Nothing was removed; only the file references were
rewritten to point at the sections.

Inlined files:
- `references/previz_pipeline.md`
- `scripts/brief_gate.py`

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.

- `scripts/frame_renderer.py (video-animatic)` — EXCLUDED by static audit: shells out via subprocess (external binaries). The staging rule allows inline only for scripts with no shell/subprocess access. The skill text still describes the workflow; run the step from the upstream repo if you need this script.
- `scripts/conform.py (video-conform)` — EXCLUDED by static audit: shells out via subprocess (external binaries). The staging rule allows inline only for scripts with no shell/subprocess access. The skill text still describes the workflow; run the step from the upstream repo if you need this script.
- `video/agents/` — EXCLUDED: not referenced by the skill text; not bundled.
- `video/commands/` — EXCLUDED: not referenced by the skill text; not bundled.
- `video/assets/example-beats.json` — EXCLUDED: not referenced by the skill text; not bundled.
- `video/assets/example-brief.json` — EXCLUDED: not referenced by the skill text; not bundled.
- `video/.claude-plugin/` — EXCLUDED: harness manifest; not bundled.
- `video/CLAUDE.md` — EXCLUDED: not referenced by the skill text; not bundled.
- `video/README.md` — EXCLUDED: not referenced by the skill text; not bundled.

# Video Director

> **Portability:** every step up to the final MP4 runs locally. Prerequisites: Python 3, ffmpeg on PATH, and Playwright (Python or Node) with its Chromium build. No account, no credits. Generated footage is an optional, opt-in upgrade per shot.

You direct short films the way previz studios do: lock the story, timing and
framing in a cheap animatic first, and spend money only on shots that survive
review. The animatic is code (a seekable HTML timeline), so it renders the same
every time and a one-word change re-renders one shot, not the film.

## Workflow

```bash
P=${CLAUDE_PLUGIN_ROOT}/skills
# 1 Brief: derive aspect + VO word budget; ask what is open; refuse what is unsafe
python3 the `scripts/brief_gate.py` section below --brief film/brief.json --out film/brief.json
# 2 Beats → timed scene (refuses beats that do not fit the length)
python3 the `scripts/beat_board.py` section of the video-beat-board skill (staged alongside this skill) --brief film/brief.json --beats film/beats.json --out film/scene.json
# 3 Lint, compile, preview, render
python3 the `scripts/motion_linter.py` section of the video-animatic skill (staged alongside this skill) --scene film/scene.json
python3 the `scripts/timeline_compiler.py` section of the video-animatic skill (staged alongside this skill) --scene film/scene.json --out film/animatic.html
python3 the `scripts/frame_renderer.py` script (NOT bundled — see the note on excluded files below) --html film/animatic.html --fps 12 --mp4 film/animatic.mp4
# 4 (previz-to-final lane only, after the animatic is approved) build the upgrade manifest
python3 the `scripts/shot_manifest.py` section of the video-animatic skill (staged alongside this skill) --scene film/scene.json --out film/shots.json
# 5 Final: switch mode to final, render at full fps, conform
python3 the `scripts/timeline_compiler.py` section of the video-animatic skill (staged alongside this skill) --scene film/scene.json --mode final --out film/final.html
python3 the `scripts/frame_renderer.py` script (NOT bundled — see the note on excluded files below) --html film/final.html --out film/frames
python3 the `scripts/conform.py` script (NOT bundled — see the note on excluded files below) --render film/frames/render.json --scene film/scene.json --vo film/vo.wav --out film/final.mp4 --run
```

Exit codes carry the decisions: `brief_gate` 3 = ask (one question at a time,
recommended answer first), 4 = refuse; `beat_board` 4 = cut words or raise the
length; `motion_linter` 4 = fix before rendering; `conform` 4 = QC failed.

## Phase gates

| Phase | Done when | Hand-off |
|---|---|---|
| Brief | `brief_gate` READY | `brief.json` with lane, aspect, VO budget |
| Beats | `beat_board` FITS | `scene.json` (greybox) |
| Animatic | linter PASS, user watched `animatic.mp4` and approved | approved scene |
| Upgrade (optional) | every shot quoted, user said yes to the total | plates in `film/plates/`, set as plate `src` |
| Final | `conform` PASS | `final.mp4`, `captions.srt` |

Show the animatic before anything else is polished. Most notes land there, and
there they cost seconds.

## Shot upgrades with a generation MCP

Only in the `previz-to-final` lane and only after the animatic is approved.
Use whatever video-generation MCP the user has connected (Higgsfield,
ElevenLabs, Adobe, Canva or another); read its tool list at run time, never
assume model ids. For each shot in `shots.json`:

1. Get the provider's price without generating (Higgsfield `generate_video`
   takes `get_cost: true`). Show per-shot and total against `budget_credits`.
2. Generate only after the user says yes to that total. One batch, no retries
   on timeout: a timed-out job may still be charged; ask before resubmitting.
3. Save the plate, set it as the shot's plate `src`, re-render that shot only
   (`frame_renderer.py --shots s2`). Text, charts and logos stay as code layers
   on top, so they never come out garbled.

Data flow: prompts and any reference stills go to that provider under the
user's account. Nothing goes anywhere else.

## Hard rules

- No render before `brief_gate` READY; no generation without a quote and a yes.
- Never generate a real person's likeness without recorded consent.
- Label generated footage as AI-generated where it is published.
- Captions ship with every final (`captions.srt`).

## Forcing-question library

Ask one at a time, recommended answer first.

1. **What should the viewer do after watching?** Recommended: one action they can take today.
2. **Where does it run first?** Recommended: the platform with the most viewers; other aspects re-render from the same scene.
3. **How long?** Recommended: 15-30 s for social; every extra 10 s needs its own reason.
4. **Is there a voice-over, and who records it?** Recommended: a recorded human read; captions either way.
5. **May any shot be generated, and what is the credit cap?** Recommended: no at first; approve the free animatic, then upgrade one hero shot.
6. **Do real people appear, and is consent recorded?** Recommended: no generated likeness without it.

## References

- the `references/previz_pipeline.md` section below — why animatic first, what each phase decides
- Sibling skills: `video-beat-board`, `video-animatic`, `video-conform`

## references/previz_pipeline.md (inlined)

# Previz-to-final: why the animatic comes first

The pipeline borrows the order film and animation studios use: decide story,
timing and framing in the cheapest medium that can show them, then spend on
the expensive medium only for what survived review. Generated video is the
expensive medium here: every clip costs credits, takes minutes, and comes back
slightly different each time.

## What each phase decides

| Phase | Decides | Cost to change it here | Cost to change it later |
|---|---|---|---|
| Brief | who, where, how long, may we spend | a sentence | the whole film |
| Beats | what is said and shown, in what order, for how long | a JSON edit | re-timing every shot |
| Animatic | framing, camera, pacing, text, transitions | seconds of re-render | regenerating paid clips |
| Upgrade | the look of a few hero shots | credits per shot | credits again |
| Conform | loudness, captions, delivery files | one ffmpeg pass | a rejected upload |

## Claims and confidence

- 🟢 Story reels and animatics (storyboards timed to scratch audio) are standard
  practice in feature animation before production; Pixar's public curriculum
  teaches it as the step that finds story problems early.
  Source: Pixar in a Box, "The art of storytelling" (Khan Academy).
- 🟢 Previsualization is an established VFX discipline for planning shots
  before shooting. Source: Okun & Zwerman (eds.), *The VES Handbook of Visual
  Effects*, previs chapter (Focal Press).
- 🟢 Claude Motion builds animations as code from text, charts, shapes and
  images, exports MP4, does not use a video model, and is a beta on Team and
  Enterprise plans. Source: Claude Help Center, "Get started with Claude Motion"
  (support.claude.com/en/articles/17454997, dated 2026-10-08).
- 🟢 HyperFrames (HeyGen, Apache-2.0) renders HTML/CSS to MP4 with headless
  Chrome and FFmpeg and ships agent skills. Source: github.com/heygen-com/hyperframes.
- 🟢 Remotion is free for individuals and companies of up to 3 people; larger
  companies need a paid license. Source: remotion.dev/docs/license/pricing.
- 🟢 Higgsfield's MCP `generate_video` accepts `get_cost: true` to return a
  price without submitting a job, takes start and end keyframe images on many
  models, and warns not to resubmit after a transport timeout. Source: the live
  MCP tool schema, read 2026-11-17. Tool names change; read them at run time.
- 🟡 Generation models still render on-screen text unreliably, which is why
  text, figures and logos stay as code layers over generated plates. This is
  widely observed; treat it as a design default, not a measured fact.
- 🟡 EU AI Act (Regulation (EU) 2024/1689) Article 50 sets transparency duties
  for AI-generated or manipulated video content ("deep fakes"), applying from
  2 August 2026. Read the article text for your case before relying on this
  summary. Source: eur-lex.europa.eu, Regulation (EU) 2024/1689.

## Why not generate everything

Generating every shot spends credits on drafts that review will reject, gives
no stable framing between shots, and puts text into a model that garbles it.
The animatic fixes all three: drafts are free, framing is locked in code, and
text never leaves code.

## scripts/brief_gate.py (inlined — save as brief_gate.py to run)

```python
#!/usr/bin/env python3
"""brief_gate.py — refuse to start a film on a brief that cannot produce one.

A short film fails before the first frame when nobody decided who it is for,
where it runs, how long it is, or whether money may be spent on generated
footage. This gate reads a brief (JSON), fills what can be derived (aspect
from platform, the voice-over word budget from the length), and either passes
it on, asks the questions that are still open, or refuses.

Lanes it assigns:
  motion-only       no generated footage; the animatic is the film (free)
  previz-to-final   the animatic is approved first, then marked shots are
                    upgraded through a generation MCP the user connected,
                    each batch quoted and confirmed before any credit is spent

Exit codes:
  0  brief is complete; normalized brief printed (or written with --out)
  2  bad input (unreadable JSON)
  3  questions still open; each comes with a recommended answer
  4  refused: over the short-form scope, or AI likeness of real people
     without recorded consent

Examples:
  brief_gate.py --sample
  brief_gate.py --brief film/brief.json --out film/brief.json
  brief_gate.py --brief film/brief.json --output json
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

PLATFORM_ASPECT = {
    "youtube": "16:9", "youtube-shorts": "9:16", "tiktok": "9:16", "instagram-reels": "9:16",
    "instagram-feed": "4:5", "linkedin": "1:1", "x": "16:9", "website": "16:9",
    "presentation": "16:9", "other": "16:9",
}
ASPECTS = {"16:9", "9:16", "1:1", "4:5"}
MAX_SECONDS = 180
VO_WPS = 2.5

SAMPLE_BRIEF = {
    "title": "Release 2.0 teaser",
    "goal": "Get existing users to try the v2 release pipeline this week.",
    "audience": "Engineering leads already on v1",
    "platform": "linkedin",
    "duration_s": 20,
    "tone": "confident, dry, no hype",
    "cta": "example.dev/v2",
    "vo": "recorded",
    "brand": {"bg": "#0b0d12", "fg": "#f5f7fa", "accent": "#5b8cff", "font_heading": "Inter", "font_body": "Inter"},
    "upgrade_allowed": True,
    "budget_credits": 60,
    "real_people": False,
}

QUESTIONS = {
    "goal": ("What should a viewer do or believe after watching, in one sentence?",
             "Name one action, e.g. 'Book a demo after seeing the 3-step setup.'"),
    "audience": ("Who is this for, specifically?",
                 "Name a role and what they already know, e.g. 'Ops managers already on v1.'"),
    "platform": ("Where will it run first?",
                 "Pick the main platform; other aspect ratios re-render from the same scene."),
    "duration_s": ("How long, in seconds?",
                   "15-30 s for social, 45-90 s for an explainer; shorter is easier to keep tight."),
    "upgrade_allowed": ("May any shot use generated footage (it costs the user's credits)?",
                        "Start with false: approve the free animatic first, then mark shots to upgrade."),
}


def gate(brief: dict) -> tuple[int, dict]:
    b = json.loads(json.dumps(brief))
    open_q, notes, refusals = [], [], []

    goal = (b.get("goal") or "").strip()
    if len(goal.split()) < 5:
        open_q.append("goal")
    if not (b.get("audience") or "").strip():
        open_q.append("audience")
    platform = (b.get("platform") or "").strip().lower()
    if platform and platform not in PLATFORM_ASPECT:
        notes.append(f"unknown platform '{platform}', treated as 'other'")
        platform = "other"
    if not platform:
        open_q.append("platform")
    b["platform"] = platform or None

    try:
        dur = float(b.get("duration_s") or 0)
    except (TypeError, ValueError):
        dur = 0
    if dur <= 0:
        open_q.append("duration_s")
    elif dur > MAX_SECONDS:
        refusals.append(f"{dur:g}s is beyond the short-form scope ({MAX_SECONDS}s); split it into chapters "
                        "of 60-90 s and brief each one")
    b["duration_s"] = dur or None

    if "upgrade_allowed" not in b:
        open_q.append("upgrade_allowed")
    upgrade = bool(b.get("upgrade_allowed"))

    aspect = b.get("aspect")
    derived = PLATFORM_ASPECT.get(platform or "other")
    if aspect and aspect not in ASPECTS:
        notes.append(f"aspect {aspect} unsupported; using {derived}")
        aspect = None
    if aspect and derived and aspect != derived and platform not in ("other", "website", "presentation"):
        notes.append(f"{platform} is usually {derived}; keeping {aspect} as asked")
    b["aspect"] = aspect or derived

    budget = b.get("budget_credits")
    if upgrade and not budget:
        notes.append("upgrade allowed but no budget_credits cap; generation stays blocked until a cap is set")
    if b.get("real_people") and upgrade and b.get("consent") is not True:
        refusals.append("the brief allows generated footage and features real people, but no recorded consent "
                        "(consent: true); get written consent or set upgrade_allowed: false")

    if dur > 0:
        b["vo_word_budget"] = int(dur * VO_WPS)
    b["lane"] = "previz-to-final" if upgrade else "motion-only"
    b["disclosure"] = ("label generated footage as AI-generated where it is published (EU AI Act Article 50 "
                       "transparency duties for deployers; check the text that applies to you)") if upgrade else None
    b.setdefault("brand", {})
    b.setdefault("vo", "none")

    if refusals:
        return 4, {"verdict": "REFUSED", "reasons": refusals, "notes": notes}
    if open_q:
        qs = [{"field": k, "question": QUESTIONS[k][0], "recommended": QUESTIONS[k][1]} for k in open_q]
        return 3, {"verdict": "ASK", "questions": qs, "notes": notes,
                   "rule": "ask one question at a time, recommended answer first"}
    return 0, {"verdict": "READY", "brief": b, "notes": notes}


def main() -> int:
    ap = argparse.ArgumentParser(description="Gate a video brief: derive aspect and VO budget, ask open questions, refuse unsafe or out-of-scope briefs.")
    ap.add_argument("--brief", help="Path to brief JSON.")
    ap.add_argument("--sample", action="store_true", help="Gate the built-in sample brief.")
    ap.add_argument("--out", help="Write the normalized brief here when READY.")
    ap.add_argument("--output", choices=["text", "json"], default="text")
    args = ap.parse_args()
    try:
        brief = SAMPLE_BRIEF if (args.sample or not args.brief) else json.loads(Path(args.brief).read_text(encoding="utf-8"))
        if not isinstance(brief, dict):
            raise ValueError("brief must be a JSON object")
    except (OSError, ValueError) as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 2
    code, result = gate(brief)
    if code == 0 and args.out:
        Path(args.out).write_text(json.dumps(result["brief"], indent=2), encoding="utf-8")
    if args.output == "json":
        print(json.dumps(result, indent=2))
    else:
        print(result["verdict"])
        if code == 0:
            b = result["brief"]
            print(f"  lane={b['lane']} platform={b['platform']} aspect={b['aspect']} "
                  f"duration={b['duration_s']:g}s vo_budget={b['vo_word_budget']} words")
        for q in result.get("questions", []):
            print(f"  ? {q['question']}\n    recommended: {q['recommended']}")
        for r in result.get("reasons", []):
            print(f"  ✗ {r}")
        for n in result.get("notes", []):
            print(f"  · {n}")
    return code


if __name__ == "__main__":
    sys.exit(main())
```
