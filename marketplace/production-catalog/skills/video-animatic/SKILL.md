---
name: video-animatic
description: 'Use when building an animation, motion graphic, kinetic type, animated chart from data, or animatic with code and rendering it to MP4 frame-exact. Compiles a scene.v1 JSON into a seekable HTML timeline, lints readability, flashes and contrast, renders with Playwright, and exports clean keyframes for AI shot upgrades.'
argument-hint: "[scene.json]"
license: MIT
metadata:
  version: 1.0.0
  build_pattern: "scene.v1 JSON → one self-contained HTML page with window.__seek(t) → deterministic Playwright frame capture → ffmpeg. Five stdlib scripts; Playwright is the only install."
  distinct_from: "demo-video (screenshot walkthroughs); markdown-html md-slides (presentations, not video); cinematic-shot-prompting (prompts for generated clips)"
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined
further down as a section with the same name — read that section when the text
says to read the file. Nothing was removed; only the file references were
rewritten to point at the sections.

Inlined files:
- `references/motion_craft.md`
- `scripts/frame_renderer.py`
- `scripts/motion_linter.py`
- `scripts/scene_model.py`
- `scripts/shot_manifest.py`
- `scripts/timeline_compiler.py`

## Note on previously excluded files (BINDER)

The script(s) below were EXCLUDED in the v7 staging under the old rule (no network access at all / no subprocess at all). They were re-audited line by line on 28 Nov 2026 and inlined under Patria's verdict of 27 Nov 2026 16:49 WIB ("jika tidak berbahaya bagi user dan binder, maka pasang sebagai inline"): the network/subprocess use is the skill's documented function, it sends nothing out, touches no credentials, and writes only where the operator points it — see `audit-skrip-r5-r9.md` in the katalog-v8 log. References to them in the text below were rewritten to point at their inline sections.

# Video Animatic

> **Portability:** Python stdlib scripts + Playwright (`pip install playwright && python -m playwright install chromium`, or Node Playwright) + ffmpeg. Free, offline with `--offline`.

The film is data. `scene.json` describes shots and layers in normalized
coordinates; the `scripts/timeline_compiler.py` section below turns it into one HTML page whose
`window.__seek(t)` draws the exact frame at time `t`. Nothing runs on a wall
clock, so frame 214 is the same pixels every render, and one changed shot
re-renders alone.

## Workflow

```bash
S=${CLAUDE_PLUGIN_ROOT}/skills/video-animatic/scripts
python3 the `scripts/motion_linter.py` section below --scene film/scene.json                 # exit 4 = fix first
python3 the `scripts/timeline_compiler.py` section below --scene film/scene.json --out film/animatic.html
# open film/animatic.html in a browser: play, scrub, review
python3 the `scripts/frame_renderer.py` section below --html film/animatic.html --fps 12 --mp4 film/animatic.mp4   # review cut
python3 the `scripts/frame_renderer.py` section below --html film/animatic.html --shots s3   # re-render one shot after an edit
python3 the `scripts/timeline_compiler.py` section below --scene film/scene.json --aspect 9:16 --out film/vertical.html   # same film, vertical
```

Always lint the target aspect too (the `scripts/motion_linter.py` section below, with --aspect 9:16): text that
fits 16:9 often leaves the safe area when re-framed.

## scene.v1 in one screen

```json
{"schema": "scene.v1",
 "meta": {"title": "Launch", "aspect": "16:9", "fps": 30, "target_duration": 12, "mode": "greybox"},
 "theme": {"bg": "#0b0d12", "fg": "#f5f7fa", "accent": "#5b8cff", "font_heading": "Inter"},
 "shots": [{"id": "s1", "duration": 4, "transition": "cut",
            "camera": {"move": "push-in", "amount": 0.06},
            "vo": "One line of narration.",
            "layers": [{"type": "text", "text": "Headline", "style": "title", "x": 0.5, "y": 0.45, "in": 0.2, "anim": "words"}]}]}
```

| Field | Values |
|---|---|
| layer `type` | `text`, `shape`, `image`, `chart` (bar/line, `data` or `csv`), `counter`, `lower_third`, `plate` (full-frame footage slot) |
| `anim` | `fade`, `rise`, `slide`, `scale`, `type`, `words`, `draw`, `grow`, `kenburns`, `none` |
| `camera.move` | `static`, `push-in`, `pull-out`, `pan-left/right`, `tilt-up/down`, `drift` |
| `transition` | `cut`, `fade` (crossfade), `dip` (through background) |
| `mode` | `greybox` (images and plates as labelled boxes) or `final` (real media; plate `src` may be an MP4) |

Text styles: `title`, `subtitle`, `body`, `caption`, `kicker`. Colours take a
hex value or a theme key (`fg`, `accent`, `muted`). `fixed: true` keeps a layer
out of the camera move.

## Linter (exit 4 blocks)

ML1 total vs target length · ML2 text leaves before it can be read · ML3
voice-over longer than its shot · ML4 more than 3 flashes per second (WCAG
2.3.1) · ML5 text contrast under 4.5:1 · ML6 layer timed outside its shot ·
ML7 upgrade shot without a prompt. Warnings: ML8 safe area, ML9 pacing, ML10
more than two fonts.

## Keyframes and the upgrade manifest

For shots marked `upgrade: true`, give the plate a storyboard still as `src`,
compile with `--mode final`, then:

```bash
python3 the `scripts/frame_renderer.py` section below --html film/final.html --out film/keyframes --keyframes
python3 the `scripts/shot_manifest.py` section below --scene film/scene.json --keyframes film/keyframes --out film/shots.json
```

`shots.json` (shots.v1) holds per shot: prompt, exact duration, aspect, a
camera-intent sentence, first/last keyframes and what stays as code overlay.
It names no provider and calls nothing; the video director quotes and sends it.
A greybox placeholder is never sent as a keyframe, because it carries no framing.

Render only pages you compiled yourself: the `scripts/frame_renderer.py` section below opens the HTML in
Chromium from `file://`, where its script can read local files. The render
browser blocks every remote request except Google Fonts and reports what it
blocked; pass `--allow-remote` only for media URLs you trust.

## Design rules

- One idea per shot; one heading face and one body face.
- Motion explains, never decorates: every move should point at what matters.
- Numbers count up, bars grow, lines draw; the viewer watches the change, not a slide.
- Keep the plate prompt free of text: titles and figures stay code.

See the `references/motion_craft.md` section below for timing, easing,
accessibility and render sources.

## references/motion_craft.md (inlined)

# Motion craft: timing, easing, accessibility, rendering

## Principles the engine encodes

| Principle | In the engine | Source | Confidence |
|---|---|---|---|
| Slow in and slow out | default `expo-out` for entrances, `ease-in-out` for camera | Thomas & Johnston, *The Illusion of Life* (1981), the 12 principles | 🟢 |
| Staging: one idea per shot | linter pacing warnings, one hero layer per beat in beat_board output | same | 🟢 |
| Short UI-scale motion | entrances 0.6-0.7 s, exits 0.3 s | Material Design 3, motion: easing and duration (m3.material.io/styles/motion) | 🟡 scaled up for video |
| No more than 3 flashes per second | ML4 blocks | WCAG 2.2 SC 2.3.1 (w3.org/WAI/WCAG22/Understanding/three-flashes-or-below-threshold) | 🟢 |
| Text contrast at least 4.5:1 | ML5 blocks on flat backgrounds | WCAG 2.2 SC 1.4.3 | 🟢 |
| Respect reduced motion in previews | the preview hides autoplay under `prefers-reduced-motion` | WCAG 2.2 SC 2.3.3 (AAA), MDN `prefers-reduced-motion` | 🟢 |

ML4 approximates WCAG 2.3.1 from shot background luminance (changes of 10% or
more of relative luminance where the darker side is under 0.80). It cannot see
flashes inside images or plates; check those on the rendered file.

## Why a seekable page instead of CSS animations

CSS and JS animations run on the browser's clock, so a screenshot taken "at
2 s" lands wherever the clock happens to be. `window.__seek(t)` computes every
property from `t` alone, so the renderer can ask for t = N / fps and get the
same frame every time. The same approach underlies HyperFrames and Remotion,
which both render by stepping a deterministic timeline in headless Chrome.

## Safe areas

ML8 keeps text 5% inside each edge. For 9:16 it also keeps clear of the top
12% and bottom 20%, where platform UI (captions, buttons, account names) sits.
These margins are working defaults, not a published standard; platforms move
their UI, so check a real upload.

## Sources

- Thomas, F. & Johnston, O., *The Illusion of Life: Disney Animation*, Abbeville Press, 1981
- Material Design 3, Motion: m3.material.io/styles/motion/overview
- W3C, WCAG 2.2: w3.org/TR/WCAG22/ (SC 1.4.3, 2.3.1, 2.3.3)
- MDN Web Docs, `prefers-reduced-motion`: developer.mozilla.org/docs/Web/CSS/@media/prefers-reduced-motion
- Playwright, `page.screenshot` and `page.evaluate`: playwright.dev/docs/screenshots
- HyperFrames, github.com/heygen-com/hyperframes (deterministic HTML-to-video rendering)
- Remotion, remotion.dev/docs (frame-based React video rendering)

## scripts/motion_linter.py (inlined — save as motion_linter.py to run)

```python
#!/usr/bin/env python3
"""motion_linter.py — check a scene.v1 file before anything is rendered or spent.

The checks are the ones that make a short film fail in review even when every
shot looks good on its own: text that leaves before it can be read, voice-over
crammed into a shot too short for it, cuts that flash, text off the safe area,
low-contrast type, layers timed outside their shot, and AI-upgrade shots with
no prompt to send.

Blocking (exit 4):
  ML1  timing      shot durations do not add up to meta.target_duration (±0.5 s)
  ML2  readability on-screen text leaves before it can be read
                   (0.5 s + words ÷ 3.0 words/s, i.e. 180 wpm, the top of Ofcom's
                   160-180 wpm subtitle guidance)
  ML3  vo-fit      voice-over needs more time than the shot gives
                   (words ÷ 2.5 words/s, a 150 wpm narration pace)
  ML4  flashes     more than 3 bright/dark flashes in any 1 s (WCAG 2.2 SC 2.3.1,
                   approximated from shot background luminance)
  ML5  contrast    text on a flat background below 4.5:1 (WCAG 2.2 SC 1.4.3)
  ML6  layer-time  a layer starts at or after its shot ends, or ends before it starts
  ML7  upgrade     a shot marked upgrade:true has no upgrade_prompt to send
Warnings (exit 0, listed):
  ML8  safe-area   estimated text box crosses a 5% edge margin (9:16 also keeps
                   clear of the top 12% and bottom 20%, where platform UI sits)
  ML9  pacing      a shot under 0.75 s, or a scene with no cut for over 8 s
  ML10 type        more than two font families

Exit codes: 0 no blocking findings, 2 bad input, 4 blocking findings.

Examples:
  motion_linter.py --sample
  motion_linter.py --scene film/scene.json --output json
  motion_linter.py --scene film/scene.json --aspect 9:16     # lint the vertical cut
"""
from __future__ import annotations

import argparse
import json
import math
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from scene_model import (ASPECTS, SAMPLE_SCENE, SceneError, normalize,  # noqa: E402
                         total_duration)

READ_WPS = 3.0
READ_LEAD = 0.5
VO_WPS = 2.5
STYLE_SIZE = {"title": 0.085, "subtitle": 0.048, "body": 0.038, "caption": 0.032, "kicker": 0.026}
HEX = re.compile(r"^#?([0-9a-fA-F]{6})$")


def words(text: str) -> float:
    """Word count for timing; a long token (URL, product code) counts as one word per 6 characters."""
    return sum(max(1.0, len(w) / 6) if len(w) > 12 else 1.0 for w in re.split(r"\s+", text or "") if w)


def rel_lum(hex_color: str) -> float | None:
    m = HEX.match((hex_color or "").strip())
    if not m:
        return None
    rgb = [int(m.group(1)[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    lin = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in rgb]
    return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2]


def contrast(a: float, b: float) -> float:
    hi, lo = max(a, b), min(a, b)
    return (hi + 0.05) / (lo + 0.05)


def resolve(theme: dict, c: str | None, default: str) -> str:
    c = c or default
    return theme.get(c, c)


def has_backdrop(shot: dict) -> bool:
    return bool(shot.get("upgrade")) or any(l["type"] in ("plate", "image") and
                                             l.get("w", 1) * l.get("h", 1) >= 0.5 or l["type"] == "plate"
                                             for l in shot["layers"])


def lint(scene: dict) -> list[dict]:
    f = []
    meta, theme = scene["meta"], scene["theme"]
    W, H = meta["width"], meta["height"]
    short = min(W, H)

    def add(rule, sev, shot, msg, fix):
        f.append({"rule": rule, "severity": sev, "shot": shot, "message": msg, "fix": fix})

    target = meta.get("target_duration")
    total = total_duration(scene)
    if target is not None and abs(total - float(target)) > 0.5:
        add("ML1", "block", None, f"shots add up to {total:.2f}s, target is {float(target):.2f}s",
            "trim or extend shot durations, or change meta.target_duration on purpose")

    fonts = {theme.get("font_heading"), theme.get("font_body")}
    t = 0.0
    lum_events = []
    for shot in scene["shots"]:
        sid, dur = shot["id"], shot["duration"]
        bg = resolve(theme, shot.get("bg"), "bg")
        bg_l = rel_lum(bg)
        lum_events.append((t, bg_l))
        backdrop = has_backdrop(shot)

        if dur < 0.75:
            add("ML9", "warn", sid, f"shot is {dur:.2f}s; under 0.75 s reads as a flash cut",
                "lengthen it or merge it with a neighbour unless the cut is deliberate")
        if dur > 8.0:
            add("ML9", "warn", sid, f"shot holds {dur:.1f}s with no cut",
                "split it or give the camera a move so the frame keeps changing")

        vo_need = words(shot.get("vo", "")) / VO_WPS
        if vo_need > dur + 1e-6:
            add("ML3", "block", sid, f"voice-over needs {vo_need:.1f}s at 150 wpm, shot is {dur:.1f}s",
                f"cut the line to {int(dur * VO_WPS)} words or lengthen the shot to {math.ceil(vo_need * 10) / 10}s")

        if shot.get("upgrade") and not (shot.get("upgrade_prompt") or "").strip():
            add("ML7", "block", sid, "upgrade:true but no upgrade_prompt",
                "write the plate prompt (subject, action, setting, light) or set upgrade:false")

        for j, L in enumerate(shot["layers"]):
            ref = f"{sid}.L{j}"
            if L["in"] >= dur or L["out"] <= L["in"]:
                add("ML6", "block", ref, f"layer timing in={L['in']} out={L['out']} does not fit a {dur}s shot",
                    "set 0 <= in < out <= duration")
                continue
            if L["type"] not in ("text", "counter", "lower_third"):
                continue
            text = L.get("text") or " ".join(str(x) for x in (L.get("title"), L.get("subtitle")) if x) \
                or f"{L.get('prefix', '')}{L.get('to', '')}{L.get('suffix', '')}"
            visible = min(L["out"], dur) - L["in"]
            need = READ_LEAD + words(text) / READ_WPS
            if L.get("style") != "caption" and visible + 1e-6 < need:
                add("ML2", "block", ref, f"'{text[:40]}' is on screen {visible:.1f}s, needs {need:.1f}s to read",
                    "show it earlier, keep it longer, or cut words")
            fg = resolve(theme, L.get("color"), "accent" if L["type"] == "counter" else "fg")
            fg_l = rel_lum(fg)
            if fg_l is not None and bg_l is not None and not backdrop and not L.get("box"):
                ratio = contrast(fg_l, bg_l)
                if ratio < 4.5:
                    add("ML5", "block", ref, f"text {fg} on {bg} is {ratio:.2f}:1",
                        "raise contrast to at least 4.5:1 or put the text on a box")
            elif backdrop and L["type"] == "text" and not L.get("box"):
                add("ML5", "warn", ref, "text over an image or AI plate; contrast cannot be checked before render",
                    "add box:true or check the rendered frame")
            if L["type"] == "text":
                size = (L.get("size") or STYLE_SIZE.get(L.get("style", "body"), 0.038)) * short
                maxw = (L.get("w") or 0.82) * W
                raw_w = len(text) * 0.52 * size
                lines = max(1, math.ceil(raw_w / maxw))
                bw, bh = min(raw_w, maxw), lines * 1.12 * size
                cx, cy = L.get("x", 0.5) * W, L.get("y", 0.5) * H
                left, right, top, bottom = cx - bw / 2, cx + bw / 2, cy - bh / 2, cy + bh / 2
                m = 0.05
                tmin, bmax = (0.12, 0.80) if H > W else (m, 1 - m)
                if left < m * W or right > (1 - m) * W or top < tmin * H or bottom > bmax * H:
                    add("ML8", "warn", ref, f"'{text[:30]}' box ~({left/W:.2f},{top/H:.2f})-({right/W:.2f},{bottom/H:.2f}) leaves the safe area",
                        "move it inward, shrink it, or set w to wrap it")
        t += dur

    for i, (start, lum) in enumerate(lum_events):
        window = [e for e in lum_events if start <= e[0] < start + 1.0]
        flips = sum(1 for a, b in zip(window, window[1:])
                    if a[1] is not None and b[1] is not None and abs(a[1] - b[1]) >= 0.1
                    and min(a[1], b[1]) < 0.8)
        if flips > 6:
            add("ML4", "block", scene["shots"][i]["id"], f"{flips} large luminance changes within 1 s",
                "space the cuts out or keep backgrounds close in brightness (WCAG 2.3.1)")
            break

    if len({x for x in fonts if x}) > 2:
        add("ML10", "warn", None, "more than two font families", "use one heading and one body face")
    return f


def main() -> int:
    ap = argparse.ArgumentParser(description="Lint a scene.v1 film for readability, timing, flashes, contrast and safe areas.")
    ap.add_argument("--scene", help="Path to scene.v1 JSON.")
    ap.add_argument("--sample", action="store_true", help="Lint the built-in sample scene.")
    ap.add_argument("--aspect", choices=sorted(ASPECTS), help="Lint as if re-framed to this aspect.")
    ap.add_argument("--output", choices=["text", "json"], default="text")
    args = ap.parse_args()
    try:
        raw = json.loads(json.dumps(SAMPLE_SCENE)) if (args.sample or not args.scene) else \
            json.loads(Path(args.scene).read_text(encoding="utf-8"))
        if args.aspect:
            raw.setdefault("meta", {})["aspect"] = args.aspect
            raw["meta"].pop("width", None)
            raw["meta"].pop("height", None)
        scene = normalize(raw)
    except (SceneError, OSError, json.JSONDecodeError) as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 2
    findings = lint(scene)
    blocking = [x for x in findings if x["severity"] == "block"]
    verdict = "BLOCKED" if blocking else ("PASS-WITH-WARNINGS" if findings else "PASS")
    if args.output == "json":
        print(json.dumps({"verdict": verdict, "blocking": len(blocking), "warnings": len(findings) - len(blocking),
                          "aspect": scene["meta"]["aspect"], "findings": findings}, indent=2))
    else:
        print(f"{verdict}: {len(blocking)} blocking, {len(findings) - len(blocking)} warnings "
              f"({scene['meta']['aspect']}, {total_duration(scene):.2f}s)")
        for x in findings:
            print(f"  [{x['severity']:5}] {x['rule']:4} {x['shot'] or '-':>8}  {x['message']}\n"
                  f"{'':23}fix: {x['fix']}")
    return 4 if blocking else 0


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/scene_model.py (inlined — save as scene_model.py to run)

```python
#!/usr/bin/env python3
"""scene_model.py — the scene.v1 model shared by the animatic tools.

A scene.v1 file is the single source of truth for one film: canvas, theme,
shots, and the layers inside each shot. Coordinates are normalized (0..1) so
one scene renders at 16:9, 9:16 or 1:1 without rewriting it.

This module loads and validates a scene, computes the shot timeline (where
each shot starts and ends once transitions are counted), and carries the
sample scene the other tools use for --sample. Stdlib only.

Run it directly to print the sample scene or the timeline of a scene file:
  scene_model.py --sample
  scene_model.py --scene my-film/scene.json --timeline
"""
from __future__ import annotations

import argparse
import copy
import json
import sys
from pathlib import Path

SCHEMA = "scene.v1"

LAYER_TYPES = {"text", "shape", "image", "chart", "counter", "lower_third", "plate"}
CAMERA_MOVES = {"static", "push-in", "pull-out", "pan-left", "pan-right",
                "tilt-up", "tilt-down", "drift"}
TRANSITIONS = {"cut", "fade", "dip"}
EASINGS = {"linear", "ease-in", "ease-out", "ease-in-out", "back-out", "expo-out"}
ANIMS = {"none", "fade", "rise", "scale", "type", "words", "draw", "grow",
         "kenburns", "slide"}

ASPECTS = {
    "16:9": (1920, 1080),
    "9:16": (1080, 1920),
    "1:1": (1080, 1080),
    "4:5": (1080, 1350),
}

DEFAULT_THEME = {
    "bg": "#0b0d12",
    "fg": "#f5f7fa",
    "accent": "#5b8cff",
    "muted": "#8a93a6",
    "font_heading": "Inter",
    "font_body": "Inter",
}

SAMPLE_SCENE = {
    "schema": SCHEMA,
    "meta": {
        "title": "Release 2.0 teaser",
        "aspect": "16:9",
        "fps": 30,
        "target_duration": 12.0,
        "mode": "greybox",
        "captions": False,
    },
    "theme": dict(DEFAULT_THEME),
    "shots": [
        {
            "id": "s1",
            "duration": 3.5,
            "transition": "cut",
            "camera": {"move": "push-in", "amount": 0.08, "ease": "ease-in-out"},
            "vo": "Your release notes are a wall of text.",
            "layers": [
                {"type": "text", "text": "Release notes nobody reads", "style": "title",
                 "x": 0.5, "y": 0.45, "in": 0.2, "anim": "words"},
                {"type": "text", "text": "v1.9 · 214 changes", "style": "kicker",
                 "x": 0.5, "y": 0.6, "in": 0.9, "anim": "fade", "color": "muted"},
            ],
        },
        {
            "id": "s2",
            "duration": 4.0,
            "transition": "fade",
            "camera": {"move": "drift", "amount": 0.04},
            "vo": "Version two ships three things that matter.",
            "upgrade": True,
            "upgrade_prompt": "Slow dolly across a dark desk, laptop screen glowing blue, shallow depth of field",
            "layers": [
                {"type": "plate", "label": "Desk at night, laptop glow"},
                {"type": "chart", "kind": "bar", "x": 0.5, "y": 0.55, "w": 0.6, "h": 0.45,
                 "data": [["Build", 41], ["Deploy", 18], ["Review", 9]],
                 "title": "Minutes saved per release", "in": 0.4, "anim": "grow"},
            ],
        },
        {
            "id": "s3",
            "duration": 4.5,
            "transition": "dip",
            "camera": {"move": "static"},
            "vo": "Ship faster. Try it today.",
            "layers": [
                {"type": "counter", "from": 0, "to": 68, "suffix": " min", "x": 0.5, "y": 0.42,
                 "style": "title", "in": 0.2, "dur": 1.6},
                {"type": "text", "text": "saved on every release", "style": "subtitle",
                 "x": 0.5, "y": 0.58, "in": 0.8, "anim": "rise"},
                {"type": "lower_third", "title": "example.dev/v2", "subtitle": "Available now",
                 "in": 1.6},
            ],
        },
    ],
}


class SceneError(ValueError):
    """Raised when a scene file cannot be used at all."""


def load_scene(path: str | Path) -> dict:
    try:
        data = json.loads(Path(path).read_text(encoding="utf-8"))
    except FileNotFoundError as exc:
        raise SceneError(f"scene file not found: {path}") from exc
    except json.JSONDecodeError as exc:
        raise SceneError(f"scene file is not valid JSON: {exc}") from exc
    return normalize(data)


def canvas_size(meta: dict) -> tuple[int, int]:
    if meta.get("width") and meta.get("height"):
        return int(meta["width"]), int(meta["height"])
    return ASPECTS.get(meta.get("aspect", "16:9"), ASPECTS["16:9"])


def normalize(scene: dict) -> dict:
    """Fill defaults and raise SceneError on structural problems."""
    if not isinstance(scene, dict):
        raise SceneError("scene must be a JSON object")
    if scene.get("schema") != SCHEMA:
        raise SceneError(f'scene.schema must be "{SCHEMA}"')
    shots = scene.get("shots")
    if not isinstance(shots, list) or not shots:
        raise SceneError("scene.shots must be a non-empty list")
    out = copy.deepcopy(scene)
    meta = out.setdefault("meta", {})
    meta.setdefault("title", "Untitled")
    meta.setdefault("aspect", "16:9")
    if meta["aspect"] not in ASPECTS and not (meta.get("width") and meta.get("height")):
        raise SceneError(f"meta.aspect must be one of {sorted(ASPECTS)} or give width and height")
    meta.setdefault("fps", 30)
    meta.setdefault("mode", "greybox")
    if meta["mode"] not in ("greybox", "final"):
        raise SceneError('meta.mode must be "greybox" or "final"')
    meta.setdefault("captions", False)
    w, h = canvas_size(meta)
    meta["width"], meta["height"] = w, h
    theme = out.setdefault("theme", {})
    for key, val in DEFAULT_THEME.items():
        theme.setdefault(key, val)
    seen = set()
    for i, shot in enumerate(out["shots"]):
        shot.setdefault("id", f"s{i + 1}")
        if shot["id"] in seen:
            raise SceneError(f"duplicate shot id {shot['id']}")
        seen.add(shot["id"])
        try:
            shot["duration"] = float(shot["duration"])
        except (KeyError, TypeError, ValueError) as exc:
            raise SceneError(f"shot {shot['id']}: duration (seconds) is required") from exc
        if shot["duration"] <= 0:
            raise SceneError(f"shot {shot['id']}: duration must be > 0")
        shot.setdefault("transition", "cut")
        if shot["transition"] not in TRANSITIONS:
            raise SceneError(f"shot {shot['id']}: transition must be one of {sorted(TRANSITIONS)}")
        shot.setdefault("transition_duration", 0.5 if shot["transition"] != "cut" else 0.0)
        cam = shot.setdefault("camera", {})
        cam.setdefault("move", "static")
        if cam["move"] not in CAMERA_MOVES:
            raise SceneError(f"shot {shot['id']}: camera.move must be one of {sorted(CAMERA_MOVES)}")
        cam.setdefault("amount", 0.06)
        cam.setdefault("ease", "ease-in-out")
        shot.setdefault("vo", "")
        shot.setdefault("upgrade", False)
        shot.setdefault("layers", [])
        for j, layer in enumerate(shot["layers"]):
            ltype = layer.get("type")
            if ltype not in LAYER_TYPES:
                raise SceneError(f"shot {shot['id']} layer {j}: type must be one of {sorted(LAYER_TYPES)}")
            layer.setdefault("in", 0.0)
            layer.setdefault("out", shot["duration"])
            layer.setdefault("anim", "fade" if ltype not in ("plate", "chart") else
                             ("grow" if ltype == "chart" else "none"))
            if layer["anim"] not in ANIMS:
                raise SceneError(f"shot {shot['id']} layer {j}: anim must be one of {sorted(ANIMS)}")
            layer.setdefault("ease", "expo-out")
            if layer["ease"] not in EASINGS:
                raise SceneError(f"shot {shot['id']} layer {j}: ease must be one of {sorted(EASINGS)}")
    return out


def timeline(scene: dict) -> list[dict]:
    """Start/end of every shot. A fade or dip overlaps nothing: shots run back
    to back, and the incoming shot's transition plays over its own first
    `transition_duration` seconds (a crossfade keeps the outgoing shot's last
    frame underneath)."""
    t = 0.0
    rows = []
    for shot in scene["shots"]:
        start = t
        end = t + shot["duration"]
        rows.append({"id": shot["id"], "start": round(start, 4), "end": round(end, 4),
                     "duration": shot["duration"], "transition": shot["transition"],
                     "upgrade": bool(shot.get("upgrade"))})
        t = end
    return rows


def total_duration(scene: dict) -> float:
    return round(sum(s["duration"] for s in scene["shots"]), 4)


def main() -> int:
    ap = argparse.ArgumentParser(description="scene.v1 model: print the sample scene or a scene's timeline.")
    ap.add_argument("--scene", help="Path to a scene.v1 JSON file.")
    ap.add_argument("--timeline", action="store_true", help="Print shot start/end times.")
    ap.add_argument("--sample", action="store_true", help="Use the built-in sample scene.")
    ap.add_argument("--output", choices=["text", "json"], default="json")
    args = ap.parse_args()
    try:
        scene = normalize(SAMPLE_SCENE) if (args.sample or not args.scene) else load_scene(args.scene)
    except SceneError as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 2
    if args.timeline:
        rows = timeline(scene)
        if args.output == "json":
            print(json.dumps({"total": total_duration(scene), "shots": rows}, indent=2))
        else:
            for r in rows:
                print(f"{r['id']:>6}  {r['start']:7.2f} → {r['end']:7.2f}  {r['transition']}"
                      f"{'  [upgrade]' if r['upgrade'] else ''}")
            print(f"total {total_duration(scene):.2f}s")
        return 0
    print(json.dumps(scene, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/shot_manifest.py (inlined — save as shot_manifest.py to run)

```python
#!/usr/bin/env python3
"""shot_manifest.py — turn the approved animatic into a provider-neutral shot list for AI upgrades.

For every shot marked upgrade:true it writes one request a video model can
take: the plate prompt, the shot's exact duration, the aspect ratio, a camera
intent sentence derived from the animatic's camera move, and (when keyframes
were rendered with frame_renderer.py --keyframes from a --mode final page,
and the plate has a storyboard still as its src) the clean first and last
frames to condition on. A greybox placeholder carries no framing, so its
frames are never sent. It also totals the generated seconds, which is the
number a credit quote is built on.

The manifest names no provider and calls nothing. Sending it to a generation
MCP is a separate, explicit step that starts with a cost quote and waits for
a yes. Text, charts and logos stay in the animatic as code layers and are
composited over the generated plate, so they are never in the prompt.

Exit codes: 0 manifest written, 2 bad input, 3 no shot is marked for upgrade.

Examples:
  shot_manifest.py --sample
  shot_manifest.py --scene film/scene.json --keyframes film/keyframes --out film/shots.json
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from scene_model import SAMPLE_SCENE, SceneError, normalize, timeline  # noqa: E402

MOVE_WORDS = {
    "static": "locked-off static camera",
    "push-in": "slow dolly push-in",
    "pull-out": "slow dolly pull-out",
    "pan-left": "smooth pan left",
    "pan-right": "smooth pan right",
    "tilt-up": "slow tilt up",
    "tilt-down": "slow tilt down",
    "drift": "gentle handheld-style drift",
}
SPEED_WORDS = [(0.04, "subtle"), (0.10, "moderate"), (9.9, "strong")]


def camera_intent(cam: dict, duration: float) -> str:
    move = cam.get("move", "static")
    if move == "static":
        return f"{MOVE_WORDS['static']} for {duration:g}s"
    amt = float(cam.get("amount", 0.06))
    speed = next(word for limit, word in SPEED_WORDS if amt <= limit)
    ease = cam.get("ease", "ease-in-out").replace("-", " ")
    return f"{speed} {MOVE_WORDS.get(move, move)} over {duration:g}s, {ease}"


def build(scene: dict, keyframes: Path | None) -> dict:
    rows = {r["id"]: r for r in timeline(scene)}
    shots = []
    for shot in scene["shots"]:
        if not shot.get("upgrade"):
            continue
        sid = shot["id"]
        kf = {}
        has_still = any(l["type"] in ("plate", "image") and l.get("src") for l in shot["layers"])
        if keyframes and has_still:
            for edge in ("first", "last"):
                p = keyframes / f"{sid}_{edge}.png"
                kf[edge] = str(p.resolve()) if p.exists() else None
        overlays = [l["type"] for l in shot["layers"] if l["type"] not in ("plate", "image")]
        shots.append({
            "id": sid,
            "start": rows[sid]["start"],
            "duration": shot["duration"],
            "aspect_ratio": scene["meta"]["aspect"],
            "prompt": (shot.get("upgrade_prompt") or "").strip(),
            "camera_intent": camera_intent(shot["camera"], shot["duration"]),
            "start_image": kf.get("first"),
            "end_image": kf.get("last"),
            "conditioning": "first+last keyframe" if kf.get("first") and kf.get("last") else
                            ("first keyframe" if kf.get("first") else "text only"),
            "keyframe_note": None if has_still else
                "the plate is a greybox placeholder, so its frames carry no framing; add a storyboard "
                "still as the plate src and render keyframes from a --mode final page to condition on it",
            "vo": shot.get("vo", ""),
            "code_overlays": overlays,
            "negative": "no on-screen text, no captions, no logos, no watermarks",
            "status": "needs-quote",
        })
    total = round(sum(s["duration"] for s in shots), 3)
    return {
        "schema": "shots.v1",
        "title": scene["meta"]["title"],
        "canvas": [scene["meta"]["width"], scene["meta"]["height"]],
        "fps": scene["meta"]["fps"],
        "upgrade_shots": len(shots),
        "generated_seconds": total,
        "motion_only_shots": len(scene["shots"]) - len(shots),
        "shots": shots,
        "next": "quote every shot with the provider's cost preflight, show the total against the budget cap, "
                "and generate only after an explicit yes",
    }


def main() -> int:
    ap = argparse.ArgumentParser(description="Build a provider-neutral upgrade manifest (shots.v1) from an approved scene.")
    ap.add_argument("--scene", help="Path to scene.v1 JSON.")
    ap.add_argument("--keyframes", help="Directory written by frame_renderer.py --keyframes.")
    ap.add_argument("--out", help="Write the manifest here (default: print only).")
    ap.add_argument("--sample", action="store_true", help="Use the built-in sample scene.")
    ap.add_argument("--output", choices=["text", "json"], default="text")
    args = ap.parse_args()
    try:
        raw = SAMPLE_SCENE if (args.sample or not args.scene) else json.loads(Path(args.scene).read_text(encoding="utf-8"))
        scene = normalize(raw)
    except (SceneError, OSError, json.JSONDecodeError) as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 2
    manifest = build(scene, Path(args.keyframes) if args.keyframes else None)
    if not manifest["shots"]:
        print("error: no shot has upgrade:true; the film is motion-only and needs no generation", file=sys.stderr)
        return 3
    if args.out:
        Path(args.out).write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    if args.output == "json":
        print(json.dumps(manifest, indent=2))
    else:
        print(f"{manifest['upgrade_shots']} shot(s) to upgrade, {manifest['generated_seconds']:g}s of generated video; "
              f"{manifest['motion_only_shots']} stay motion graphics")
        for s in manifest["shots"]:
            print(f"  {s['id']:>6}  {s['duration']:g}s  {s['aspect_ratio']}  [{s['conditioning']}]  {s['camera_intent']}")
            print(f"{'':10}prompt: {s['prompt']}")
        if args.out:
            print(f"manifest: {args.out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/timeline_compiler.py (inlined — save as timeline_compiler.py to run)

```python
#!/usr/bin/env python3
"""timeline_compiler.py — compile a scene.v1 file into one self-contained HTML page.

The page holds every shot and layer and exposes one deterministic function,
window.__seek(t), that draws the exact frame at time t (seconds). Nothing
animates on its own clock, so a renderer can capture frame N at t = N / fps
and get the same pixels every run. Opened in a browser without ?render=1, the
page shows a preview with play/pause and a scrubber.

Add ?plateonly=1 to the URL to hide every layer except images and plates
(used to render clean keyframes for AI shot upgrades).

Modes (meta.mode):
  greybox  the animatic: images and AI plates become labelled grey boxes, so
           the cut can be judged on timing and framing before anything is spent
  final    images, chart colours and plate videos (layer "src") are drawn as is

Data: a chart layer takes inline "data" ([[label, value], ...]) or "csv"
(a two-column file, read at compile time, path relative to the scene file).

Exit codes: 0 compiled, 2 bad input (scene invalid or unreadable).

Examples:
  timeline_compiler.py --sample --out /tmp/animatic.html
  timeline_compiler.py --scene film/scene.json --out film/animatic.html
  timeline_compiler.py --scene film/scene.json --aspect 9:16 --mode final --out film/vertical.html
"""
from __future__ import annotations

import argparse
import csv
import html
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from scene_model import (ASPECTS, SAMPLE_SCENE, SceneError, load_scene,  # noqa: E402
                         normalize, timeline, total_duration)

ENGINE_JS = r"""
(function () {
  const SCENE = __SCENE_JSON__;
  const W = SCENE.meta.width, H = SCENE.meta.height;
  const MODE = SCENE.meta.mode;
  const TH = SCENE.theme;
  const RENDER = new URLSearchParams(location.search).has('render');
  const PLATEONLY = new URLSearchParams(location.search).has('plateonly');
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, p) => a + (b - a) * p;
  const EASE = {
    'linear': p => p,
    'ease-in': p => p * p * p,
    'ease-out': p => 1 - Math.pow(1 - p, 3),
    'ease-in-out': p => p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2,
    'back-out': p => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2); },
    'expo-out': p => p === 1 ? 1 : 1 - Math.pow(2, -10 * p)
  };
  const color = c => (c && TH[c]) ? TH[c] : (c || TH.fg);
  const STYLE = {
    title:    {size: 0.085, weight: 800, font: 'heading', track: '-0.02em'},
    subtitle: {size: 0.048, weight: 600, font: 'heading', track: '-0.01em'},
    body:     {size: 0.038, weight: 400, font: 'body', track: '0'},
    caption:  {size: 0.032, weight: 500, font: 'body', track: '0'},
    kicker:   {size: 0.026, weight: 700, font: 'body', track: '0.12em', upper: true}
  };
  const short = Math.min(W, H);

  const stage = document.getElementById('stage');
  stage.style.width = W + 'px'; stage.style.height = H + 'px';
  stage.style.background = TH.bg;

  let t0 = 0;
  const shots = SCENE.shots.map((s, i) => {
    const el = document.createElement('div');
    el.className = 'shot'; el.dataset.id = s.id;
    el.style.background = s.bg ? color(s.bg) : TH.bg;
    const cam = document.createElement('div'); cam.className = 'cam';
    const hud = document.createElement('div'); hud.className = 'hud';
    el.appendChild(cam); el.appendChild(hud); stage.appendChild(el);
    const layers = s.layers.map(L => build(L, s, L.fixed || L.type === 'lower_third' ? hud : cam));
    if (SCENE.meta.captions && s.vo) layers.push(build({type: 'text', text: s.vo, style: 'caption',
      x: 0.5, y: 0.9, in: 0, out: s.duration, anim: 'none', box: true}, s, hud));
    const rec = {s, el, cam, layers, start: t0, end: t0 + s.duration, i};
    t0 += s.duration;
    return rec;
  });
  const TOTAL = t0;

  function place(node, L, anchorCenter = true) {
    node.style.position = 'absolute';
    node.style.left = ((L.x ?? 0.5) * W) + 'px';
    node.style.top = ((L.y ?? 0.5) * H) + 'px';
    node.dataset.base = anchorCenter ? 'translate(-50%,-50%)' : '';
  }

  function build(L, s, parent) {
    const n = document.createElement('div');
    const rec = {L, n, kind: L.type, extra: {}};
    if (L.type === 'text') {
      const st = STYLE[L.style || 'body'] || STYLE.body;
      const size = (L.size || st.size) * short;
      n.className = 'txt';
      n.style.fontFamily = (st.font === 'heading' ? TH.font_heading : TH.font_body) + ', system-ui, sans-serif';
      n.style.fontSize = size + 'px'; n.style.fontWeight = L.weight || st.weight;
      n.style.letterSpacing = st.track; n.style.color = color(L.color);
      n.style.textAlign = L.align || 'center';
      n.style.maxWidth = ((L.w || 0.82) * W) + 'px';
      if (st.upper) n.style.textTransform = 'uppercase';
      if (L.box) { n.style.background = 'rgba(0,0,0,0.62)'; n.style.padding = '0.25em 0.6em'; n.style.borderRadius = '0.2em'; }
      const text = L.text || '';
      if (L.anim === 'words') {
        rec.extra.words = text.split(/(\s+)/).map(w => { const sp = document.createElement('span'); sp.textContent = w; sp.style.display = 'inline-block'; sp.style.whiteSpace = 'pre'; n.appendChild(sp); return sp; });
      } else { n.textContent = text; }
      rec.extra.text = text;
      place(n, L);
    } else if (L.type === 'shape') {
      n.className = 'shp';
      n.style.width = ((L.w || 0.2) * W) + 'px'; n.style.height = ((L.h || 0.2) * H) + 'px';
      n.style.background = color(L.color || 'accent');
      if (L.shape === 'circle') n.style.borderRadius = '50%';
      if (L.shape === 'line') n.style.height = Math.max(2, (L.h || 0.004) * H) + 'px';
      if (L.radius) n.style.borderRadius = (L.radius * short) + 'px';
      place(n, L);
    } else if (L.type === 'image' || L.type === 'plate') {
      const full = L.type === 'plate';
      const box = full ? {x: 0.5, y: 0.5, w: 1, h: 1} : L;
      n.style.width = ((box.w || 0.4) * W) + 'px'; n.style.height = ((box.h || 0.4) * H) + 'px';
      n.style.overflow = 'hidden';
      const label = L.label || L.src || (full ? (s.upgrade_prompt || 'AI plate') : 'image');
      if (MODE === 'greybox' || !L.src) {
        n.className = full ? 'grey plate' : 'grey';
        n.innerHTML = '<span>' + (full ? 'PLATE · ' : 'IMG · ') + escapeHtml(label) + '</span>';
        n.querySelector('span').style.fontSize = (0.024 * short) + 'px';
      } else if (/\.(mp4|webm|mov)$/i.test(L.src)) {
        const v = document.createElement('video');
        v.src = L.src; v.muted = true; v.preload = 'auto'; v.playsInline = true;
        v.style.width = '100%'; v.style.height = '100%'; v.style.objectFit = L.fit || 'cover';
        n.appendChild(v); rec.extra.video = v;
      } else {
        const im = document.createElement('img'); im.src = L.src;
        im.style.width = '100%'; im.style.height = '100%'; im.style.objectFit = L.fit || 'cover';
        n.appendChild(im); rec.extra.img = im;
      }
      place(n, box);
    } else if (L.type === 'chart') {
      const cw = (L.w || 0.6) * W, ch = (L.h || 0.45) * H;
      n.style.width = cw + 'px'; n.style.height = ch + 'px';
      const NS = 'http://www.w3.org/2000/svg';
      const svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('width', cw); svg.setAttribute('height', ch);
      n.appendChild(svg);
      const data = L.data || [];
      const max = Math.max(...data.map(d => +d[1]), 1);
      const fs = 0.024 * short;
      const top = (L.title ? fs * 2.2 : fs * 0.5) + fs * 1.8, bottom = fs * 2.0;
      if (L.title) { const tt = document.createElementNS(NS, 'text'); tt.textContent = L.title; tt.setAttribute('x', cw / 2); tt.setAttribute('y', fs * 1.2); tt.setAttribute('text-anchor', 'middle'); tt.setAttribute('fill', TH.muted); tt.setAttribute('font-size', fs); tt.setAttribute('font-family', TH.font_body + ', system-ui'); svg.appendChild(tt); }
      const plotH = ch - top - bottom;
      const fill = MODE === 'greybox' ? '#c9cdd6' : color(L.color || 'accent');
      rec.extra.bars = []; rec.extra.vals = [];
      if ((L.kind || 'bar') === 'bar') {
        const gap = cw / data.length;
        data.forEach((d, k) => {
          const r = document.createElementNS(NS, 'rect');
          const bw = gap * 0.62;
          r.setAttribute('x', k * gap + (gap - bw) / 2); r.setAttribute('width', bw); r.setAttribute('fill', fill); r.setAttribute('rx', bw * 0.06);
          svg.appendChild(r);
          const lab = document.createElementNS(NS, 'text'); lab.textContent = d[0]; lab.setAttribute('x', k * gap + gap / 2); lab.setAttribute('y', ch - bottom + fs * 1.3); lab.setAttribute('text-anchor', 'middle'); lab.setAttribute('fill', TH.fg); lab.setAttribute('font-size', fs); lab.setAttribute('font-family', TH.font_body + ', system-ui'); svg.appendChild(lab);
          const val = document.createElementNS(NS, 'text'); val.setAttribute('x', k * gap + gap / 2); val.setAttribute('text-anchor', 'middle'); val.setAttribute('fill', TH.fg); val.setAttribute('font-size', fs * 1.1); val.setAttribute('font-weight', 700); val.setAttribute('font-family', TH.font_body + ', system-ui'); svg.appendChild(val);
          rec.extra.bars.push({r, val, v: +d[1], h: plotH * (+d[1] / max), base: top + plotH});
        });
      } else {
        const pl = document.createElementNS(NS, 'polyline');
        const pts = data.map((d, k) => [(k / Math.max(1, data.length - 1)) * cw, top + plotH - plotH * (+d[1] / max)]);
        pl.setAttribute('points', pts.map(p => p.join(',')).join(' '));
        pl.setAttribute('fill', 'none'); pl.setAttribute('stroke', fill); pl.setAttribute('stroke-width', 0.008 * short);
        pl.setAttribute('stroke-linejoin', 'round'); pl.setAttribute('stroke-linecap', 'round');
        svg.appendChild(pl);
        let len = 0; for (let k = 1; k < pts.length; k++) len += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]);
        pl.style.strokeDasharray = len; rec.extra.line = {pl, len};
      }
      place(n, L);
    } else if (L.type === 'counter') {
      const st = STYLE[L.style || 'title'] || STYLE.title;
      n.className = 'txt';
      n.style.fontFamily = TH.font_heading + ', system-ui, sans-serif';
      n.style.fontSize = ((L.size || st.size) * short) + 'px'; n.style.fontWeight = st.weight;
      n.style.color = color(L.color || 'accent'); n.style.fontVariantNumeric = 'tabular-nums';
      place(n, L);
    } else if (L.type === 'lower_third') {
      n.className = 'l3';
      const bar = document.createElement('div'); bar.className = 'l3bar'; bar.style.background = color(L.color || 'accent');
      const t1 = document.createElement('div'); t1.textContent = L.title || ''; t1.style.fontSize = (0.036 * short) + 'px'; t1.style.fontWeight = 700;
      const t2 = document.createElement('div'); t2.textContent = L.subtitle || ''; t2.style.fontSize = (0.024 * short) + 'px'; t2.style.color = TH.muted;
      const txt = document.createElement('div'); txt.appendChild(t1); txt.appendChild(t2);
      n.appendChild(bar); n.appendChild(txt);
      n.style.fontFamily = TH.font_body + ', system-ui'; n.style.color = TH.fg;
      n.style.gap = (0.016 * short) + 'px';
      bar.style.width = (0.008 * short) + 'px';
      place(n, {x: L.x ?? 0.07, y: L.y ?? 0.8}, false);
      n.dataset.base = 'translate(0,-50%)';
    }
    parent.appendChild(n);
    return rec;
  }

  function escapeHtml(s) { return String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c])); }

  function fmt(v, L) {
    const d = L.decimals || 0;
    const num = Number(v).toLocaleString('en-US', {minimumFractionDigits: d, maximumFractionDigits: d});
    return (L.prefix || '') + num + (L.suffix || '');
  }

  function drawLayer(rec, lt, sdur) {
    const L = rec.L, n = rec.n;
    const inDur = L.dur || (L.anim === 'type' || L.anim === 'words' ? Math.max(0.6, (rec.extra.text || '').length * 0.03) : 0.7);
    const ease = EASE[L.ease] || EASE['expo-out'];
    const visible = lt >= L.in && lt < L.out && !(PLATEONLY && L.type !== 'plate' && L.type !== 'image');
    n.style.visibility = visible ? 'visible' : 'hidden';
    if (!visible) return;
    const p = ease(clamp((lt - L.in) / inDur, 0, 1));
    const outFade = L.out < sdur ? clamp((L.out - lt) / 0.3, 0, 1) : 1;
    let tf = n.dataset.base || '', op = 1;
    switch (L.anim) {
      case 'fade': op = p; break;
      case 'rise': op = p; tf += ` translateY(${(1 - p) * 0.04 * H}px)`; break;
      case 'slide': op = p; tf += ` translateX(${(1 - p) * -0.06 * W}px)`; break;
      case 'scale': op = p; tf += ` scale(${lerp(0.86, 1, p)})`; break;
      case 'draw': tf += ` scaleX(${p})`; break;
      case 'kenburns': tf += ` scale(${lerp(1, 1.08, clamp((lt - L.in) / Math.max(0.01, L.out - L.in), 0, 1))})`; op = clamp((lt - L.in) / 0.4, 0, 1); break;
      case 'type': n.textContent = rec.extra.text.slice(0, Math.round(rec.extra.text.length * clamp((lt - L.in) / inDur, 0, 1))); break;
      case 'words': {
        const ws = rec.extra.words, k = ws.length;
        ws.forEach((sp, i) => { const q = ease(clamp(((lt - L.in) - i * (inDur / Math.max(1, k)) * 0.8) / 0.45, 0, 1)); sp.style.opacity = q; sp.style.transform = `translateY(${(1 - q) * 0.3}em)`; });
        break;
      }
      default: break;
    }
    if (L.type === 'lower_third') { op = p; tf += ` translateX(${(1 - p) * -0.05 * W}px)`; }
    if (L.type === 'counter') {
      const q = ease(clamp((lt - L.in) / (L.dur || 1.4), 0, 1));
      n.textContent = fmt(lerp(L.from || 0, L.to || 0, q), L); op = clamp((lt - L.in) / 0.25, 0, 1);
    }
    if (L.type === 'chart') {
      const q = clamp((lt - L.in) / (L.dur || 1.4), 0, 1);
      if (rec.extra.bars.length) {
        rec.extra.bars.forEach((b, i) => {
          const qi = ease(clamp(q * 1.4 - i * 0.12, 0, 1));
          const hh = b.h * qi;
          b.r.setAttribute('y', b.base - hh); b.r.setAttribute('height', Math.max(0, hh));
          b.val.setAttribute('y', b.base - hh - 0.012 * short); b.val.textContent = qi > 0.02 ? fmt(b.v * qi, L) : '';
        });
      } else if (rec.extra.line) {
        rec.extra.line.pl.style.strokeDashoffset = rec.extra.line.len * (1 - ease(q));
      }
    }
    n.style.opacity = op * outFade;
    n.style.transform = tf.trim();
  }

  function camera(rec, lt) {
    const c = rec.s.camera || {}, a = c.amount ?? 0.06;
    const p = (EASE[c.ease] || EASE['ease-in-out'])(clamp(lt / rec.s.duration, 0, 1));
    let tf = '';
    switch (c.move) {
      case 'push-in': tf = `scale(${1 + a * p})`; break;
      case 'pull-out': tf = `scale(${1 + a * (1 - p)})`; break;
      case 'pan-left': tf = `scale(${1 + a}) translateX(${lerp(a / 2, -a / 2, p) * W}px)`; break;
      case 'pan-right': tf = `scale(${1 + a}) translateX(${lerp(-a / 2, a / 2, p) * W}px)`; break;
      case 'tilt-up': tf = `scale(${1 + a}) translateY(${lerp(-a / 2, a / 2, p) * H}px)`; break;
      case 'tilt-down': tf = `scale(${1 + a}) translateY(${lerp(a / 2, -a / 2, p) * H}px)`; break;
      case 'drift': tf = `scale(${1 + a}) translate(${Math.sin(p * Math.PI) * a * 0.3 * W}px, ${(p - 0.5) * a * 0.4 * H}px)`; break;
      default: tf = '';
    }
    rec.cam.style.transform = tf;
  }

  async function seek(t) {
    t = clamp(t, 0, Math.max(0, TOTAL - 1e-6));
    const waits = [];
    shots.forEach((rec, i) => {
      const s = rec.s, td = s.transition_duration || 0;
      const next = shots[i + 1];
      const holdForNext = next && next.s.transition === 'fade' ? (next.s.transition_duration || 0) : 0;
      let lt = t - rec.start, op = 0;
      if (t >= rec.start && t < rec.end) {
        op = 1;
        if (s.transition === 'fade' && i > 0) op = clamp(lt / Math.max(0.001, td), 0, 1);
        if (s.transition === 'dip' && i > 0) op = clamp((lt - td / 2) / Math.max(0.001, td / 2), 0, 1);
      } else if (t >= rec.end && t < rec.end + holdForNext) {
        op = 1; lt = s.duration - 1e-6;
      }
      if (next && next.s.transition === 'dip' && t >= rec.end - (next.s.transition_duration || 0) / 2 && t < rec.end) {
        op = Math.min(op, clamp((rec.end - t) / Math.max(0.001, (next.s.transition_duration || 0) / 2), 0, 1));
      }
      rec.el.style.opacity = op;
      rec.el.style.visibility = op > 0 ? 'visible' : 'hidden';
      rec.el.style.zIndex = i;
      if (op > 0) {
        camera(rec, lt);
        rec.layers.forEach(l => {
          drawLayer(l, lt, s.duration);
          const v = l.extra.video;
          if (v) waits.push(new Promise(res => { const target = clamp(lt - l.L.in, 0, (v.duration || 1e9) - 0.001); if (Math.abs(v.currentTime - target) < 1e-3) return res(); v.addEventListener('seeked', () => res(), {once: true}); v.currentTime = target; }));
        });
      }
    });
    if (document.fonts && document.fonts.ready) waits.push(document.fonts.ready);
    await Promise.all(waits);
    return t;
  }

  window.__scene = SCENE;
  window.__duration = TOTAL;
  window.__seek = seek;
  window.__ready = (async () => {
    const imgs = [...document.images].map(im => im.complete ? 1 : new Promise(r => { im.onload = im.onerror = r; }));
    await Promise.all(imgs);
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
    await seek(0);
    return true;
  })();

  if (!RENDER) {
    document.body.classList.add('preview');
    const fit = () => { const sc = Math.min((innerWidth - 32) / W, (innerHeight - 96) / H, 1); stage.style.transform = `scale(${sc})`; document.getElementById('wrap').style.height = (H * sc) + 'px'; document.getElementById('wrap').style.width = (W * sc) + 'px'; };
    addEventListener('resize', fit); fit();
    const bar = document.getElementById('scrub'), lab = document.getElementById('time'), btn = document.getElementById('play');
    bar.max = TOTAL; let playing = false, last = 0, cur = 0;
    const show = () => { lab.textContent = cur.toFixed(2) + ' / ' + TOTAL.toFixed(2) + 's'; bar.value = cur; };
    bar.addEventListener('input', () => { cur = +bar.value; seek(cur); show(); });
    const tick = now => { if (!playing) return; cur += (now - last) / 1000; last = now; if (cur >= TOTAL) { cur = 0; } seek(cur); show(); requestAnimationFrame(tick); };
    btn.addEventListener('click', () => { playing = !playing; btn.textContent = playing ? 'Pause' : 'Play'; last = performance.now(); if (playing) requestAnimationFrame(tick); });
    addEventListener('keydown', e => { if (e.code === 'Space') { e.preventDefault(); btn.click(); } });
    show();
  }
})();
"""

PAGE = """<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>__TITLE__</title>
__FONTS__
<style>
  html, body { margin: 0; padding: 0; background: #000; }
  body.preview { background: #15171c; color: #e8eaef; font: 14px system-ui, sans-serif;
    display: flex; flex-direction: column; align-items: center; padding: 16px; box-sizing: border-box; }
  #wrap { position: relative; overflow: hidden; }
  #stage { position: relative; overflow: hidden; transform-origin: 0 0; }
  .shot, .cam, .hud { position: absolute; inset: 0; }
  .cam { transform-origin: 50% 50%; will-change: transform; }
  .txt { white-space: pre-wrap; line-height: 1.12; }
  .grey { display: flex; align-items: center; justify-content: center; text-align: center;
    background: repeating-linear-gradient(45deg, #3a3f4a 0 24px, #343843 24px 48px);
    color: #d6d9e0; border: 2px dashed #8a93a6; box-sizing: border-box; font-family: system-ui, sans-serif; }
  .grey.plate { align-items: flex-start; justify-content: flex-start; }
  .grey.plate span { margin: 2.5%; }
  .grey span { background: rgba(0,0,0,0.55); padding: 0.4em 0.8em; border-radius: 0.3em; max-width: 80%; }
  .l3 { display: flex; align-items: stretch; }
  .l3bar { border-radius: 2px; }
  #controls { display: none; gap: 12px; align-items: center; margin-top: 12px; width: min(100%, 960px); }
  body.preview #controls { display: flex; }
  #scrub { flex: 1; }
  button { font: inherit; padding: 6px 14px; border-radius: 6px; border: 1px solid #4a5060; background: #252830; color: inherit; cursor: pointer; }
  #time { font-variant-numeric: tabular-nums; min-width: 9em; text-align: right; }
  @media (prefers-reduced-motion: reduce) { body.preview #play { display: none; } }
</style>
</head>
<body>
<div id="wrap"><div id="stage"></div></div>
<div id="controls"><button id="play">Play</button><input id="scrub" type="range" min="0" step="0.01" value="0"><span id="time"></span></div>
<script>
__ENGINE__
</script>
</body>
</html>
"""

GOOGLE_SAFE = {"Inter", "Roboto", "Open Sans", "Lato", "Montserrat", "Poppins", "Source Sans 3",
               "IBM Plex Sans", "IBM Plex Serif", "Playfair Display", "Merriweather", "Space Grotesk",
               "DM Sans", "Manrope", "JetBrains Mono"}


def read_csv_data(path: Path) -> list:
    rows = []
    with path.open(newline="", encoding="utf-8") as fh:
        for i, row in enumerate(csv.reader(fh)):
            if len(row) < 2:
                continue
            try:
                rows.append([row[0], float(row[1])])
            except ValueError:
                if i == 0:
                    continue  # header row
                raise SceneError(f"{path}: row {i + 1} value is not a number: {row[1]!r}")
    if not rows:
        raise SceneError(f"{path}: no numeric rows")
    return rows


def resolve_assets(scene: dict, base: Path) -> dict:
    """Inline chart CSVs and make relative media paths relative to the output page."""
    for shot in scene["shots"]:
        for layer in shot["layers"]:
            if layer["type"] == "chart" and layer.get("csv") and not layer.get("data"):
                layer["data"] = read_csv_data((base / layer["csv"]).resolve())
            if layer["type"] == "chart" and not layer.get("data"):
                raise SceneError(f"shot {shot['id']}: chart layer needs data or csv")
    return scene


def fonts_link(theme: dict, offline: bool) -> str:
    if offline:
        return ""
    fams = []
    for key in ("font_heading", "font_body"):
        f = theme.get(key)
        if f in GOOGLE_SAFE and f not in fams:
            fams.append(f)
    if not fams:
        return ""
    q = "&".join("family=" + f.replace(" ", "+") + ":wght@400;500;600;700;800" for f in fams)
    return f'<link rel="stylesheet" href="https://fonts.googleapis.com/css2?{q}&display=block">'


def compile_scene(scene: dict, offline: bool = False) -> str:
    payload = json.dumps(scene, ensure_ascii=False).replace("<", "\\u003c")  # no </script>, <!-- or <script in the page
    engine = ENGINE_JS.replace("__SCENE_JSON__", payload)
    return (PAGE.replace("__TITLE__", html.escape(scene["meta"].get("title", "Animatic")))
                .replace("__FONTS__", fonts_link(scene["theme"], offline))
                .replace("__ENGINE__", engine))


def main() -> int:
    ap = argparse.ArgumentParser(description="Compile a scene.v1 JSON file into a self-contained, seekable HTML animatic.")
    ap.add_argument("--scene", help="Path to scene.v1 JSON.")
    ap.add_argument("--sample", action="store_true", help="Compile the built-in sample scene.")
    ap.add_argument("--out", help="Output HTML path (default: animatic.html next to the scene, or stdout summary only with --sample).")
    ap.add_argument("--aspect", choices=sorted(ASPECTS), help="Override meta.aspect (re-frame the same scene).")
    ap.add_argument("--mode", choices=["greybox", "final"], help="Override meta.mode.")
    ap.add_argument("--offline", action="store_true", help="Do not link Google Fonts (system fonts only).")
    ap.add_argument("--output", choices=["text", "json"], default="text", help="Summary format.")
    args = ap.parse_args()

    try:
        if args.sample or not args.scene:
            raw = json.loads(json.dumps(SAMPLE_SCENE))
            base = Path.cwd()
        else:
            raw = json.loads(Path(args.scene).read_text(encoding="utf-8"))
            base = Path(args.scene).resolve().parent
        if args.aspect:
            raw.setdefault("meta", {})["aspect"] = args.aspect
            raw["meta"].pop("width", None)
            raw["meta"].pop("height", None)
        if args.mode:
            raw.setdefault("meta", {})["mode"] = args.mode
        scene = resolve_assets(normalize(raw), base)
    except (SceneError, FileNotFoundError, json.JSONDecodeError) as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 2

    page = compile_scene(scene, offline=args.offline)
    out = args.out
    if out is None and not (args.sample or not args.scene):
        out = str(Path(args.scene).resolve().parent / "animatic.html")
    if out:
        Path(out).parent.mkdir(parents=True, exist_ok=True)
        Path(out).write_text(page, encoding="utf-8")

    summary = {
        "html": out,
        "bytes": len(page.encode("utf-8")),
        "mode": scene["meta"]["mode"],
        "canvas": [scene["meta"]["width"], scene["meta"]["height"]],
        "fps": scene["meta"]["fps"],
        "duration": total_duration(scene),
        "shots": timeline(scene),
        "next": "open the HTML in a browser to preview, then frame_renderer.py to render frames",
    }
    if args.output == "json":
        print(json.dumps(summary, indent=2))
    else:
        print(f"compiled {len(scene['shots'])} shots, {summary['duration']:.2f}s, "
              f"{summary['canvas'][0]}x{summary['canvas'][1]} @ {summary['fps']}fps, mode={summary['mode']}")
        print(f"html: {out or '(not written; pass --out)'} ({summary['bytes']} bytes)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/frame_renderer.py (inlined — save as frame_renderer.py to run)

The script the commands above call is inlined here verbatim — upstream `video/skills/video-animatic/scripts/frame_renderer.py`, MIT, alirezarezvani/claude-skills @ d3cc4c620288c571a95efc898edc91f522acaa7f. Audited 28 Nov 2026 (see `audit-skrip-r5-r9.md` in the katalog-v8 log): standard library plus the skill's own scene_model.py (already inlined in this file — save that block as scene_model.py in the same folder); it drives Playwright (Python or Node) and ffmpeg via subprocess with fixed argument lists, no shell — the skill's documented render function; the render browser blocks every remote request except Google Fonts unless the operator passes --allow-remote; no credentials, no eval/exec; it writes only to the operator's --out directory. It imports `scene_model`, which is inlined in this same file (see "## scripts/scene_model.py (inlined — save as scene_model.py to run)") — save that block as `scene_model.py` in the same folder. BINDER ships skills as text only, so there is no separate `scripts/frame_renderer.py` file: save the block below as `frame_renderer.py` in this skill's folder first, then run the commands above against the saved file.

```python
#!/usr/bin/env python3
"""frame_renderer.py — render a compiled animatic page to numbered PNG frames.

Frame N is captured at t = N / fps by calling the page's window.__seek(t), so
renders are deterministic: the same scene gives the same frames every run, and
you can re-render only the shots you changed (--shots s2,s4) without touching
the rest. Writes render.json (canvas, fps, frame count, each shot's first and
last frame) next to the frames; video-conform and shot_manifest read it.

Backends (--backend auto tries them in this order):
  python   Playwright for Python
  node     Playwright for Node (node must be on PATH)
No backend found → exit 3, pointing at the install steps in the skill's SKILL.md. Nothing here calls a paid
service; Google Fonts is the only network fetch, and only if the scene asks
for a Google font (compile with --offline to skip it).

Exit codes: 0 rendered (or planned with --dry-run), 2 bad input, 3 no backend,
4 render failed.

Examples:
  frame_renderer.py --sample                      # dry-run plan for the sample, no browser
  frame_renderer.py --html film/animatic.html --out film/frames
  frame_renderer.py --html film/animatic.html --out film/frames --fps 12   # quick animatic
  frame_renderer.py --html film/animatic.html --out film/frames --shots s2 --mp4 film/cut.mp4
  frame_renderer.py --html film/animatic.html --out film/keyframes --keyframes   # plate-only first/last frame of upgrade shots
"""
from __future__ import annotations

import argparse
import json
import math
import os
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from scene_model import SAMPLE_SCENE, normalize, timeline, total_duration  # noqa: E402

STEP_TIMEOUT = 3600  # seconds; a stuck browser or encode fails with exit 4 instead of hanging
SCENE_RE = re.compile(r"const SCENE = (\{.*?\});\n", re.S)

# Network policy for the render browser: local files, inline data and the Google Fonts the
# compiler links are allowed; any other http(s) request is blocked unless --allow-remote,
# so a shared scene.json cannot make the renderer fetch arbitrary hosts.
FONT_HOSTS = ("fonts.googleapis.com", "fonts.gstatic.com")


def request_allowed(url: str, allow_remote: bool) -> bool:
    from urllib.parse import urlsplit
    parts = urlsplit(url)
    if parts.scheme in ("file", "data", "blob", "about"):
        return True
    if parts.scheme in ("http", "https"):
        return allow_remote or parts.hostname in FONT_HOSTS
    return False


NODE_RUNNER = r"""
const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const job = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: job.width, height: job.height }, deviceScaleFactor: 1 });
  await page.route('**/*', route => {
    const u = new URL(route.request().url());
    const ok = ['file:', 'data:', 'blob:', 'about:'].includes(u.protocol) ||
      (['http:', 'https:'].includes(u.protocol) && (job.allowRemote || job.fontHosts.includes(u.hostname)));
    if (ok) return route.continue();
    console.log('BLOCKED ' + u.href);
    return route.abort();
  });
  await page.goto(job.url, { waitUntil: 'load' });
  await page.evaluate(() => window.__ready);
  for (const f of job.frames) {
    await page.evaluate(t => window.__seek(t), f.t);
    await page.screenshot({ path: f.path, clip: { x: 0, y: 0, width: job.width, height: job.height } });
  }
  await browser.close();
})().catch(e => { console.error(e && e.stack || e); process.exit(4); });
"""


def scene_from_html(html_path: Path) -> dict:
    text = html_path.read_text(encoding="utf-8")
    m = SCENE_RE.search(text)
    if not m:
        raise ValueError(f"{html_path} is not a timeline_compiler.py page (no SCENE block)")
    return json.loads(m.group(1).replace("<\\/", "</"))


def plan_frames(scene: dict, fps: float, out_dir: Path, only: set[str] | None) -> tuple[list, list]:
    total = total_duration(scene)
    n = max(1, int(math.floor(total * fps + 1e-6)))
    shots = []
    for row in timeline(scene):
        first = int(math.ceil(row["start"] * fps - 1e-6))
        last = min(n - 1, int(math.ceil(row["end"] * fps - 1e-6)) - 1)
        shots.append({**row, "first_frame": first, "last_frame": max(first, last)})
    frames = []
    for i in range(n):
        if only:
            owner = next((s for s in shots if s["first_frame"] <= i <= s["last_frame"]), None)
            # a fade into the next shot changes this shot's tail too, so render both
            if owner is None or owner["id"] not in only:
                continue
        frames.append({"i": i, "t": round(i / fps, 6), "path": str(out_dir / f"frame_{i:05d}.png")})
    return frames, shots


def pick_backend(choice: str) -> str | None:
    def has_python() -> bool:
        try:
            import playwright.sync_api  # noqa: F401
            return True
        except ImportError:
            return False

    def has_node() -> bool:
        if not shutil.which("node"):
            return False
        # probe from a clean dir: the runner lives in a temp dir, so resolve the same way and
        # never load a node_modules planted in the user's working directory
        with tempfile.TemporaryDirectory() as tmp:
            r = subprocess.run(["node", "-e", "require('playwright')"], capture_output=True, cwd=tmp)
        return r.returncode == 0

    if choice == "python":
        return "python" if has_python() else None
    if choice == "node":
        return "node" if has_node() else None
    if has_python():
        return "python"
    if has_node():
        return "node"
    return None


def render_python(url: str, width: int, height: int, frames: list, allow_remote: bool) -> list:
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={"width": width, "height": height}, device_scale_factor=1)
        blocked: list = []

        def gate(route):
            if request_allowed(route.request.url, allow_remote):
                route.continue_()
            else:
                blocked.append(route.request.url)
                route.abort()

        page.route("**/*", gate)
        page.goto(url, wait_until="load")
        page.evaluate("() => window.__ready")
        for f in frames:
            page.evaluate("t => window.__seek(t)", f["t"])
            page.screenshot(path=f["path"], clip={"x": 0, "y": 0, "width": width, "height": height})
        browser.close()
    return blocked


def render_node(url: str, width: int, height: int, frames: list, allow_remote: bool) -> list:
    with tempfile.TemporaryDirectory() as tmp:
        runner = Path(tmp) / "runner.cjs"
        job = Path(tmp) / "job.json"
        runner.write_text(NODE_RUNNER, encoding="utf-8")
        job.write_text(json.dumps({"url": url, "width": width, "height": height, "frames": frames,
                                    "allowRemote": allow_remote, "fontHosts": list(FONT_HOSTS)}), encoding="utf-8")
        r = subprocess.run(["node", str(runner), str(job)], capture_output=True, text=True, cwd=tmp,
                           timeout=STEP_TIMEOUT)
        if r.returncode != 0:
            raise RuntimeError(r.stderr.strip()[-2000:] or "node renderer failed")
        return [ln[8:] for ln in r.stdout.splitlines() if ln.startswith("BLOCKED ")]


def encode_mp4(frames_dir: Path, fps: float, mp4: Path) -> list:
    return ["ffmpeg", "-y", "-loglevel", "error", "-framerate", f"{fps:g}",
            "-i", str(frames_dir / "frame_%05d.png"), "-c:v", "libx264", "-pix_fmt", "yuv420p",
            "-crf", "18", "-movflags", "+faststart", str(mp4)]


def main() -> int:
    ap = argparse.ArgumentParser(description="Render a compiled animatic HTML page to deterministic PNG frames (Playwright).")
    ap.add_argument("--html", help="Page written by timeline_compiler.py.")
    ap.add_argument("--out", help="Frames directory (default: frames/ next to the page).")
    ap.add_argument("--fps", type=float, help="Override the scene fps (12 is plenty for a review animatic).")
    ap.add_argument("--shots", help="Comma-separated shot ids to re-render; other frames are left as they are.")
    ap.add_argument("--backend", choices=["auto", "python", "node"], default="auto")
    ap.add_argument("--keyframes", action="store_true",
                    help="Render only the first and last frame of each upgrade shot, plates and images only, as <shot>_first.png / <shot>_last.png.")
    ap.add_argument("--mp4", help="Also encode the frames to this MP4 (H.264, no audio; use video-conform for the real cut).")
    ap.add_argument("--allow-remote", action="store_true",
                    help="Let the page fetch remote http(s) media; by default only local files and Google Fonts load.")
    ap.add_argument("--dry-run", action="store_true", help="Print the frame plan without launching a browser.")
    ap.add_argument("--sample", action="store_true", help="Dry-run plan for the built-in sample scene.")
    ap.add_argument("--output", choices=["text", "json"], default="text")
    args = ap.parse_args()

    try:
        if args.sample or not args.html:
            scene = normalize(SAMPLE_SCENE)
            html_path = Path("animatic.html")
            args.dry_run = True
        else:
            html_path = Path(args.html).resolve()
            scene = normalize(scene_from_html(html_path))
    except (OSError, ValueError) as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 2

    fps = args.fps or float(scene["meta"]["fps"])
    if fps <= 0 or fps > 120:
        print("error: --fps must be between 0 and 120", file=sys.stderr)
        return 2
    out_dir = Path(args.out).resolve() if args.out else html_path.parent / "frames"
    only = {s.strip() for s in args.shots.split(",")} if args.shots else None
    if only:
        unknown = only - {s["id"] for s in scene["shots"]}
        if unknown:
            print(f"error: unknown shot ids: {sorted(unknown)}", file=sys.stderr)
            return 2
    frames, shots = plan_frames(scene, fps, out_dir, only)
    query = "?render=1"
    if args.keyframes:
        query += "&plateonly=1"
        frames = []
        for sh in shots:
            if sh["upgrade"] and (not only or sh["id"] in only):
                frames.append({"i": sh["first_frame"], "t": round(sh["start"] + 1e-3, 6),
                               "path": str(out_dir / f"{sh['id']}_first.png")})
                frames.append({"i": sh["last_frame"], "t": round(sh["end"] - 1e-3, 6),
                               "path": str(out_dir / f"{sh['id']}_last.png")})
        if not frames:
            print("error: --keyframes found no shots with upgrade:true", file=sys.stderr)
            return 2
    w, h = scene["meta"]["width"], scene["meta"]["height"]
    report = {
        "schema": "render.v1",
        "html": str(html_path),
        "frames_dir": str(out_dir),
        "pattern": "frame_%05d.png",
        "width": w, "height": h, "fps": fps,
        "duration": total_duration(scene),
        "frame_count": max(1, int(math.floor(total_duration(scene) * fps + 1e-6))),
        "rendered": len(frames),
        "shots": shots,
        "mode": scene["meta"]["mode"],
    }

    if args.dry_run:
        report["backend"] = None
        report["dry_run"] = True
    else:
        backend = pick_backend(args.backend)
        if backend is None:
            print("error: no renderer found. Install Playwright for Python or Node with its Chromium build;\n"
                  "  the video-animatic SKILL.md 'Portability' line has the exact steps.", file=sys.stderr)
            return 3
        out_dir.mkdir(parents=True, exist_ok=True)
        url = html_path.as_uri() + query
        try:
            if backend == "python":
                blocked = render_python(url, w, h, frames, args.allow_remote)
            else:
                blocked = render_node(url, w, h, frames, args.allow_remote)
        except Exception as exc:  # renderer errors come from the browser, keep the message
            print(f"error: render failed ({backend}): {exc}", file=sys.stderr)
            return 4
        report["backend"] = backend
        if blocked:
            report["blocked_requests"] = sorted(set(blocked))
            print(f"warning: blocked {len(report['blocked_requests'])} remote request(s), e.g. "
                  f"{report['blocked_requests'][0]}; use local files or pass --allow-remote", file=sys.stderr)
        report["keyframes"] = bool(args.keyframes)
        (out_dir / ("keyframes.json" if args.keyframes else "render.json")).write_text(json.dumps(report, indent=2), encoding="utf-8")
        if args.mp4:
            if not shutil.which("ffmpeg"):
                print("error: ffmpeg not found for --mp4", file=sys.stderr)
                return 3
            try:
                r = subprocess.run(encode_mp4(out_dir, fps, Path(args.mp4)), capture_output=True, text=True,
                                   timeout=STEP_TIMEOUT)
            except subprocess.TimeoutExpired:
                print(f"error: ffmpeg did not finish within {STEP_TIMEOUT}s", file=sys.stderr)
                return 4
            if r.returncode != 0:
                print(f"error: ffmpeg failed: {r.stderr.strip()[-800:]}", file=sys.stderr)
                return 4
            report["mp4"] = str(Path(args.mp4).resolve())

    if args.output == "json":
        print(json.dumps(report, indent=2))
    else:
        verb = "planned" if report.get("dry_run") else f"rendered with {report['backend']}"
        print(f"{verb}: {report['rendered']}/{report['frame_count']} frames, {w}x{h} @ {fps:g}fps → {out_dir}")
        for s in shots:
            print(f"  {s['id']:>6}  frames {s['first_frame']:>5}–{s['last_frame']:<5} {s['start']:.2f}–{s['end']:.2f}s"
                  f"{'  [upgrade]' if s['upgrade'] else ''}")
        if report.get("mp4"):
            print(f"mp4: {report['mp4']}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
```
