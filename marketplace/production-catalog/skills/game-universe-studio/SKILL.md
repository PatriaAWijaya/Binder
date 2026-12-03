---
name: "game-universe-studio"
description: "Use when building a browser game prototype (Canvas, WebGL, Three.js, PixiJS, Babylon) and its character turnaround sheet, sprite set, procedural Web Audio sound effects or showcase card. Checks the game's asset manifest with game_manifest_validator.py before you ship it."
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `references/character-ortho-spec.md`
- `references/game-manifest-schema.md`
- `references/web-audio-synth-primitives.md`
- `scripts/game_manifest_validator.py`
- `examples/indie-game-showcase-manifest.json`

Save the scripts together in one folder before running them.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.

- `hooks/hooks.json` — EXCLUDED: plugin/group hook harness (router manifest + shared router); BINDER has no Claude Code hook harness.
- `hooks/skill_router.py` — EXCLUDED: plugin/group hook harness (router manifest + shared router); BINDER has no Claude Code hook harness.
- `hooks/skill_routes.json` — EXCLUDED: plugin/group hook harness (router manifest + shared router); BINDER has no Claude Code hook harness.

References to other skills (paths starting with `../` or naming another skill) are left as written; they resolve to that skill's own staged file in the catalog.


# Game Universe Studio

Plan the assets of a small browser game as one JSON manifest, then check that manifest before any art is generated or any code is wired up. The manifest holds the viewport, the main character's turnaround sheet and palette, the sprite animations, the procedural sound cues and the showcase card. A mismatch found here costs a JSON edit; found after the sprites are drawn, it costs a redraw.

Camera moves and shot language are out of scope; use `cinematic-shot-prompting` for those.

## Workflow

1. **Write the manifest.** Start from the `examples/indie-game-showcase-manifest.json` section below. Field rules are in the `references/game-manifest-schema.md` section below.
2. **Lock the character.** Fill `character` with all four turnaround views, the sheet size and 3 to 6 palette colors, and write the image prompt from the `references/character-ortho-spec.md` section below (head-unit proportions, HEX palette, invariant features, no perspective change between views).
3. **Define the sounds.** Each `audio_cues` entry is one oscillator sweep. Build them with the recipes in the `references/web-audio-synth-primitives.md` section below, resume the `AudioContext` on the first user gesture, and keep peak gain at or below 0.4.
4. **Validate.** Fix every BLOCKER; read each WARN and fix it or keep it on purpose:
   ```bash
   python3 the `scripts/game_manifest_validator.py` section below --manifest game-manifest.json
   python3 the `scripts/game_manifest_validator.py` section below --manifest game-manifest.json --strict --format json
   ```
   Exit 0 means valid, 1 means BLOCKERs (or WARNs under `--strict`), 2 means the file is missing or not a JSON object. Run `--sample` to see a passing report.
5. **Only then generate.** Generate the turnaround sheet first, then sprites from it, so every frame inherits the locked palette and proportions.

## What the validator checks

| Area | BLOCKER | WARN |
|---|---|---|
| Meta | missing `title`, unknown `engine` | `game_id` not kebab-case |
| Viewport | width or height missing or not positive | `aspect_ratio` disagrees with width:height |
| Character | | missing turnaround view, palette outside 3 to 6 colors, invalid HEX |
| Sprites | frames, fps or `tile_size` not positive, no `action` | no sprites defined |
| Audio | gain outside (0, 1], frequency outside 20 Hz to 20 kHz, duration not positive | unknown oscillator type, gain above 0.4 |
| Showcase card | `contrast_ratio` below 4.5 (WCAG 2.2 AA body text) | invalid `theme_accent` HEX |

The validator checks numbers it is given. It does not measure contrast from colors or listen to audio; `contrast_ratio` is the value you measured.

## references/character-ortho-spec.md (inlined)

# Character Consistency Orthographic Specification

## Purpose

Generative image pipelines frequently drift in facial anatomy, clothing textures, and scale when prompting different views. This specification provides deterministic prompting anchors to keep the character consistent across game turnarounds and sprite extractions.

## 4-View Orthographic Plane

A complete game character sheet requires 4 locked perspectives arranged on a single high-resolution canvas (minimum 2048x2048):

1. **Front View (0° Yaw, 0° Pitch)**:
   - Symmetrical T-pose or relaxed A-pose.
   - Arms positioned away from torso to expose costume contour lines.
   - Neutral diffuse studio lighting without directional shadow bias.

2. **Three-Quarter View (45° Yaw, 0° Pitch)**:
   - Reveals facial depth, nose bridge, ear placement, and shoulder volume.
   - Confirms weapon holster or accessory placement on hips/back.

3. **Side Profile View (90° Yaw, 0° Pitch)**:
   - Locks cranial shape, silhouette thickness, footwear contours, and hair volume.
   - Essential for side-scroller sprite mapping and 3D modeling baseline reference.

4. **Rear View (180° Yaw, 0° Pitch)**:
   - Critical for third-person camera perspective.
   - Details backpack, cape, hair tie, spinal armor plates, and footwear heels.

## Anchor Rules for Prompt Generation

- **Geometric Lock**: Define anatomical proportions in fixed head units (e.g., "7.5 heads tall, broad athletic build").
- **Palette Lock**: Specify exactly 3 to 5 HEX color values directly in the prompt (e.g., primary tunic `#1a1a24`, cybernetic glow `#00e5ff`, metallic trim `#e0e0e0`).
- **Feature Consistency**: Name invariant signature markers (e.g., "scar across left eyebrow", "mechanical right arm with exposed piston").
- **Exclusion Clause**: Explicitly forbid camera focal length changes, fisheye distortion, and dynamic dramatic perspective tilt across the sheet.

## references/game-manifest-schema.md (inlined)

# Game Manifest Schema Specification

## Overview

The Game Asset Manifest formalizes the interface between visual generative assets, character consistency turnarounds, and web browser runtime execution. It standardizes viewport bounds, character orthographic sheets, animation loops, and audio triggers into a verifiable JSON contract.

## Schema Fields

### 1. Root Properties
- `game_id` (string, required): Unique kebab-case identifier for the game prototype.
- `title` (string, required): Human-readable game title.
- `version` (string, semver): Semantic version string (e.g., `1.0.0`).
- `engine` (string, required): One of `canvas2d`, `webgl`, `threejs`, `babylon`, `pixijs`.
- `viewport` (object, required): Viewport geometry:
  - `width` (int): Base render target width.
  - `height` (int): Base render target height.
  - `aspect_ratio` (string): Standard display ratio (`16:9`, `4:3`, `1:1`).
  - `canvas_id` (string, optional): Target DOM canvas element ID.

### 2. Character Specification
- `id` (string, required): Identifier for the primary character/avatar.
- `turnaround_views` (array of string): Must include standard views `["front", "three_quarter", "profile", "back"]`.
- `sheet_dimensions` (object): Width and height of the combined orthographic turnaround sheet.
- `palette_locks` (array of string): 3 to 6 primary HEX color codes defining the locked wardrobe and skin tones to prevent color drift across frames.

### 3. Sprite Matrix
Array of animation definitions:
- `action` (string): State name (`idle`, `run`, `jump`, `attack`, `steer`).
- `frames` (int): Number of consecutive animation keyframes.
- `fps` (int): Target playback frame rate.
- `tile_size` (array of 2 ints): `[width, height]` in pixels per frame.

### 4. Audio Cues
Array of procedural zero-dependency Web Audio synthesizers:
- `name` (string): Trigger name invoked by game events.
- `type` (string): Web Audio oscillator waveform (`sine`, `square`, `sawtooth`, `triangle`).
- `freq_start` (number): Starting frequency in Hz, 20 to 20,000.
- `freq_end` (number): Ending frequency in Hz (for pitch sweeps), 20 to 20,000.
- `duration_ms` (number): Tone duration in milliseconds.
- `gain` (number): Peak amplitude in (0, 1]. Values above 0.4 raise a warning (see `web-audio-synth-primitives.md`).

### 5. Bento Card Presentation
Metadata for catalog showcase rendering:
- `badge` (string): Genre tag or badge label (e.g., `Arcade`, `WebGL 3D`, `Action RPG`).
- `contrast_ratio` (number): WCAG compliant contrast ratio against dark theme background (minimum 4.5).
- `theme_accent` (string): HEX color used for borders, glows, and CTA accents.

## references/web-audio-synth-primitives.md (inlined)

# Zero-Dependency Web Audio Synth Primitives

## Architecture

Modern web games often fail to ship with responsive audio due to large asset download sizes, CORS loading issues, or missing sound files. The Web Audio API allows instant, zero-asset sound synthesis directly through procedural code.

## Core Oscillator Recipes

### 1. Arcade Jump / Blip (Frequency Sweep)
```javascript
function playArcadeBlip(ctx = new (window.AudioContext || window.webkitAudioContext)()) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'square';
  osc.frequency.setValueAtTime(440, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.08);
  gain.gain.setValueAtTime(0.15, ctx.currentTime);
  gain.gain.linearRampToValueAtTime(0.01, ctx.currentTime + 0.08);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + 0.08);
}
```

### 2. Hit / Explosion (Noise & Low Sawtooth)
```javascript
function playHitSound(ctx) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(150, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(30, ctx.currentTime + 0.15);
  gain.gain.setValueAtTime(0.3, ctx.currentTime);
  gain.gain.linearRampToValueAtTime(0.01, ctx.currentTime + 0.15);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + 0.15);
}
```

### 3. Laser Slash / Whoosh
```javascript
function playLaserSlash(ctx) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(900, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(180, ctx.currentTime + 0.12);
  gain.gain.setValueAtTime(0.2, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + 0.12);
}
```

## Production Guidelines

- Always resume the `AudioContext` on the first user interaction (`click`, `keydown`, or `touchstart`) to satisfy browser autoplay policies.
- Clamp master gain below `0.4` to prevent clipping and protect user hearing across different headphones and laptop speakers.

## scripts/game_manifest_validator.py (inlined — save as game_manifest_validator.py to run)

```python
#!/usr/bin/env python3
"""Validate game showcase assets, sprite sheet contracts, audio cue manifests, and runtime mounts.

Checks that indie web game manifests adhere to modular browser runtime contracts:
  - Meta: valid title, engine runtime, canvas aspect ratio.
  - Character Consistency: 4-angle turnaround contracts and locked palette tokens.
  - Sprite Matrix: action keyframes, bounding box constraints, tile dimensions.
  - Web Audio Cues: frequency envelopes, gain limits, procedural synthesizer parameters.
  - Bento Layout: high-contrast ratio, accessibility badges, responsive layout specs.

Deterministic, zero external dependencies (Python stdlib only).
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys

SUPPORTED_ENGINES = {"canvas2d", "webgl", "threejs", "babylon", "pixijs"}
SUPPORTED_OSCILLATORS = {"sine", "square", "sawtooth", "triangle"}
HEX_COLOR_RE = re.compile(r"^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$")

SAMPLE_FIXTURE = {
    "game_id": "cyber-samurai-odyssey",
    "title": "Cyber Samurai Odyssey",
    "engine": "webgl",
    "viewport": {
        "width": 1280,
        "height": 720,
        "aspect_ratio": "16:9"
    },
    "character": {
        "id": "hero-ronin",
        "turnaround_views": ["front", "three_quarter", "profile", "back"],
        "sheet_dimensions": {"width": 2048, "height": 2048},
        "palette_locks": ["#00e5ff", "#ff007f", "#1a1a24", "#e0e0e0"]
    },
    "sprites": [
        {"action": "idle", "frames": 4, "fps": 8, "tile_size": [128, 128]},
        {"action": "run", "frames": 8, "fps": 12, "tile_size": [128, 128]},
        {"action": "strike", "frames": 6, "fps": 14, "tile_size": [128, 128]}
    ],
    "audio_cues": [
        {"name": "laser_slash", "type": "sawtooth", "freq_start": 880, "freq_end": 220, "duration_ms": 120, "gain": 0.25},
        {"name": "dash_whoosh", "type": "sine", "freq_start": 300, "freq_end": 100, "duration_ms": 180, "gain": 0.20},
        {"name": "arcade_blip", "type": "square", "freq_start": 440, "freq_end": 880, "duration_ms": 80, "gain": 0.15}
    ],
    "bento_card": {
        "badge": "Action RPG",
        "contrast_ratio": 4.5,
        "theme_accent": "#00e5ff"
    }
}


KEBAB_RE = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
REQUIRED_VIEWS = ("front", "three_quarter", "profile", "back")
MIN_FREQ_HZ, MAX_FREQ_HZ = 20, 20000
SAFE_GAIN = 0.4
MIN_CONTRAST = 4.5


def _num(value) -> float | None:
    """Return value as a float when it is a real number (not bool), else None."""
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return None
    return float(value)


def _positive(value) -> bool:
    n = _num(value)
    return n is not None and n > 0


def _section(data: dict, key: str, kind: type):
    value = data.get(key)
    return value if isinstance(value, kind) else kind()


def validate_manifest(data: dict) -> list[dict]:
    findings: list[dict] = []

    def add(severity: str, field: str, message: str) -> None:
        findings.append({"severity": severity, "field": field, "message": message})

    # Meta
    if not data.get("title"):
        add("BLOCKER", "title", "Missing game title")
    game_id = data.get("game_id")
    if game_id is not None and not (isinstance(game_id, str) and KEBAB_RE.match(game_id)):
        add("WARN", "game_id", f"game_id should be kebab-case, got {game_id!r}")
    engine = data.get("engine")
    if engine not in SUPPORTED_ENGINES:
        add("BLOCKER", "engine",
            f"Unsupported or missing engine {engine!r}. Choose from {sorted(SUPPORTED_ENGINES)}")

    # Viewport
    viewport = _section(data, "viewport", dict)
    width, height = viewport.get("width"), viewport.get("height")
    if not (_positive(width) and _positive(height)):
        add("BLOCKER", "viewport", "Viewport width and height must be positive numbers")
    else:
        ratio = viewport.get("aspect_ratio")
        if isinstance(ratio, str) and re.match(r"^\d+:\d+$", ratio):
            rw, rh = (int(x) for x in ratio.split(":"))
            if rh and abs(width / height - rw / rh) > 0.01:
                add("WARN", "viewport.aspect_ratio",
                    f"aspect_ratio {ratio} does not match {width}x{height}")
        elif ratio is not None:
            add("WARN", "viewport.aspect_ratio", f"aspect_ratio should look like 16:9, got {ratio!r}")

    # Character
    char = _section(data, "character", dict)
    if char:
        views = set(char.get("turnaround_views") or [])
        missing = [v for v in REQUIRED_VIEWS if v not in views]
        if missing:
            add("WARN", "character.turnaround_views", f"Turnaround is missing views: {missing}")
        palette = char.get("palette_locks") or []
        if not 3 <= len(palette) <= 6:
            add("WARN", "character.palette_locks",
                f"Lock 3 to 6 palette colors, got {len(palette)}")
        for hex_code in palette:
            if not (isinstance(hex_code, str) and HEX_COLOR_RE.match(hex_code)):
                add("WARN", "character.palette_locks", f"Invalid HEX color code: {hex_code!r}")

    # Sprites
    sprites = _section(data, "sprites", list)
    if not sprites:
        add("WARN", "sprites", "No sprite animations defined")
    for i, s in enumerate(sprites):
        s = s if isinstance(s, dict) else {}
        if not s.get("action"):
            add("BLOCKER", f"sprites[{i}].action", "Action name required")
        for key in ("frames", "fps"):
            if not _positive(s.get(key)):
                add("BLOCKER", f"sprites[{i}].{key}", f"{key} must be a positive number")
        tile = s.get("tile_size")
        if not (isinstance(tile, list) and len(tile) == 2 and all(_positive(t) for t in tile)):
            add("BLOCKER", f"sprites[{i}].tile_size", "tile_size must be [width, height] with positive values")

    # Audio cues
    for i, a in enumerate(_section(data, "audio_cues", list)):
        a = a if isinstance(a, dict) else {}
        if a.get("type") not in SUPPORTED_OSCILLATORS:
            add("WARN", f"audio_cues[{i}].type",
                f"Invalid oscillator {a.get('type')!r}. Choose from {sorted(SUPPORTED_OSCILLATORS)}")
        gain = _num(a.get("gain"))
        if gain is None or not 0 < gain <= 1.0:
            add("BLOCKER", f"audio_cues[{i}].gain", "gain must be a number in (0, 1]")
        elif gain > SAFE_GAIN:
            add("WARN", f"audio_cues[{i}].gain", f"gain {gain} is above the {SAFE_GAIN} safe ceiling")
        for key in ("freq_start", "freq_end"):
            freq = _num(a.get(key))
            if freq is None or not MIN_FREQ_HZ <= freq <= MAX_FREQ_HZ:
                add("BLOCKER", f"audio_cues[{i}].{key}",
                    f"{key} must be between {MIN_FREQ_HZ} and {MAX_FREQ_HZ} Hz")
        if not _positive(a.get("duration_ms")):
            add("BLOCKER", f"audio_cues[{i}].duration_ms", "duration_ms must be positive")

    # Showcase card
    card = _section(data, "bento_card", dict)
    if card:
        contrast = _num(card.get("contrast_ratio"))
        if contrast is None or contrast < MIN_CONTRAST:
            add("BLOCKER", "bento_card.contrast_ratio",
                f"contrast_ratio must be at least {MIN_CONTRAST} (WCAG 2.2 AA body text)")
        accent = card.get("theme_accent")
        if accent is not None and not (isinstance(accent, str) and HEX_COLOR_RE.match(accent)):
            add("WARN", "bento_card.theme_accent", f"Invalid HEX color code: {accent!r}")

    return findings


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description=__doc__.split("\n\n")[0],
        formatter_class=argparse.RawDescriptionHelpFormatter
    )
    src = parser.add_mutually_exclusive_group(required=True)
    src.add_argument("-m", "--manifest", help="path to game asset manifest JSON file")
    src.add_argument("--sample", action="store_true", help="run validation on embedded sample manifest fixture")
    parser.add_argument("--format", choices=["text", "json"], default="text",
                        help="output format (default: text)")
    parser.add_argument("--strict", action="store_true", help="treat warnings as blockers")

    args = parser.parse_args(argv)

    if args.sample:
        data = SAMPLE_FIXTURE
    else:
        if not os.path.isfile(args.manifest):
            print(f"Error: file not found: {args.manifest}", file=sys.stderr)
            return 2
        with open(args.manifest, "r", encoding="utf-8") as f:
            try:
                data = json.load(f)
            except json.JSONDecodeError as exc:
                print(f"Error: invalid JSON in {args.manifest}: {exc}", file=sys.stderr)
                return 2
        if not isinstance(data, dict):
            print(f"Error: {args.manifest} must hold a JSON object", file=sys.stderr)
            return 2

    findings = validate_manifest(data)
    blockers = sum(1 for f in findings if f["severity"] == "BLOCKER")
    warns = sum(1 for f in findings if f["severity"] == "WARN")
    is_valid = (blockers == 0) and (not args.strict or warns == 0)

    if args.format == "json":
        report = {
            "valid": is_valid,
            "blockers": blockers,
            "warnings": warns,
            "findings": findings,
            "manifest_summary": {
                "title": data.get("title"),
                "engine": data.get("engine"),
                "character_id": _section(data, "character", dict).get("id"),
                "sprite_count": len(_section(data, "sprites", list)),
                "audio_cue_count": len(_section(data, "audio_cues", list))
            }
        }
        print(json.dumps(report, indent=2))
    else:
        status_text = "PASS" if is_valid else "FAIL"
        print(f"Validation Result: {status_text} (Blockers: {blockers}, Warnings: {warns})")
        for f in findings:
            print(f"  [{f['severity']}] {f['field']}: {f['message']}")
        if is_valid:
            print(f"Manifest '{data.get('title')}' passed every check.")

    return 0 if is_valid else 1


if __name__ == "__main__":
    sys.exit(main())
```

## examples/indie-game-showcase-manifest.json (inlined)

```json
{
  "game_id": "arcade-speed-chase",
  "title": "Arcade Speed Chase 3D",
  "version": "1.0.0",
  "engine": "threejs",
  "viewport": {
    "width": 1280,
    "height": 720,
    "aspect_ratio": "16:9",
    "canvas_id": "game-canvas-mount"
  },
  "character": {
    "id": "driver-neo",
    "turnaround_views": ["front", "three_quarter", "profile", "back"],
    "sheet_dimensions": {
      "width": 2048,
      "height": 2048
    },
    "palette_locks": ["#ffaa00", "#11111a", "#00ffff", "#ffffff"]
  },
  "sprites": [
    {
      "action": "idle",
      "frames": 4,
      "fps": 6,
      "tile_size": [128, 128]
    },
    {
      "action": "steer_left",
      "frames": 4,
      "fps": 12,
      "tile_size": [128, 128]
    },
    {
      "action": "steer_right",
      "frames": 4,
      "fps": 12,
      "tile_size": [128, 128]
    },
    {
      "action": "boost",
      "frames": 6,
      "fps": 16,
      "tile_size": [128, 128]
    }
  ],
  "audio_cues": [
    {
      "name": "engine_rev",
      "type": "sawtooth",
      "freq_start": 80,
      "freq_end": 240,
      "duration_ms": 300,
      "gain": 0.3
    },
    {
      "name": "nitro_boost",
      "type": "square",
      "freq_start": 350,
      "freq_end": 700,
      "duration_ms": 200,
      "gain": 0.25
    },
    {
      "name": "coin_pickup",
      "type": "sine",
      "freq_start": 988,
      "freq_end": 1319,
      "duration_ms": 90,
      "gain": 0.2
    }
  ],
  "bento_card": {
    "badge": "Retro Racer",
    "contrast_ratio": 5.2,
    "theme_accent": "#ffaa00",
    "description": "High-octane retro racing prototype built with lightweight procedural canvas rendering."
  }
}
```
