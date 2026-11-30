---
name: "cinematic-shot-prompting"
description: "Use when creating camera movement, cinematic angles, or motion prompts for AI video generators like Runway Gen-3, Kling, and Luma. Compiles narrative prose into a strict 7-slot camera motion contract."
license: MIT
metadata:
  version: 1.1.0
  author: Peng Guo
  category: marketing-skill
  updated: 2026-11-11
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `references/camera-mechanics.md`
- `scripts/motion_contract_compiler.py`

Save the scripts together in one folder before running them.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.

- `.claude-plugin/plugin.json` — EXCLUDED: Claude Code plugin harness manifest; not bundled.
- `hooks/hooks.json` — EXCLUDED: plugin/group hook harness (router manifest + shared router); BINDER has no Claude Code hook harness.
- `hooks/skill_router.py` — EXCLUDED: plugin/group hook harness (router manifest + shared router); BINDER has no Claude Code hook harness.
- `hooks/skill_routes.json` — EXCLUDED: plugin/group hook harness (router manifest + shared router); BINDER has no Claude Code hook harness.

References to other skills (paths starting with `../` or naming another skill) are left as written; they resolve to that skill's own staged file in the catalog.


# Cinematic Shot Prompting

## Overview

Use this skill when AI video generators produce warped backgrounds, perspective jitter, or morphing characters during dynamic camera moves. Video diffusion models (such as Runway Gen-3 Alpha, Kling AI, Luma Dream Machine, and Sora) do not have intrinsic 3D coordinate awareness; generic adjectives like "cinematic orbit" or "dramatic zoom" frequently lead to severe hallucinations.

This skill translates natural narrative descriptions into a formal **7-Slot Camera Motion Contract**, providing explicit mechanical anchors, velocity paths, and parallax ratios that diffusion engines can reliably render.

## Core Capabilities

- **7-Slot Motion Contract Compilation**: Converts informal scene notes into physics-grounded camera vectors.
- **Dolly vs. Zoom Decoupling**: Explicitly separates physical lens position translation from optical focal length adjustments.
- **Rigid Parallax Anchoring**: Establishes occlusion velocity differentials between foreground occluders and background horizons to prevent background melting.
- **Subject Bounding-Box Locking**: Ensures consistent subject tracking without accidental character deformation.
- **Terminal Frame Landing**: Defines landing coordinates and terminal focal states.

## The 7-Slot Motion Contract Specification

Every compiled shot adheres to this 7-point specification:

```markdown
1. [Anchor Axis]: Fixed 3D origin coordinate in scene space.
2. [Optical Mechanism]: Physical translation (Dolly, Track, Crane, Jib, Orbital arm) vs optical zoom.
3. [Velocity Profile]: Linear continuous rate or ease-in / ease-out curve.
4. [Subject Lock]: Bounding-box tracking anchor (e.g. eye line, torso center) vs decoupled pan.
5. [Parallax Mechanics]: Relative motion velocity between foreground elements and distant horizon.
6. [Environmental Response]: Volumetric lighting shifts, lens reflections, and weather refraction.
7. [Terminal Landing]: Fixed end-frame composition, focal plane, and final framing state.
```

## Workflows

### 1. Compile Camera Motion with CLI Tool

You can compile narrative intentions using the built-in compiler script:

```bash
# Natural language intent parsing:
python3 the `scripts/motion_contract_compiler.py` section below \
  --intent "A lone detective walking in neon rain at night, camera orbits slowly around him" \
  --format markdown

# JSON output for automated agent pipelines:
python3 the `scripts/motion_contract_compiler.py` section below \
  --intent "Rapid drone crane ascending over ancient mountain peaks at dusk" \
  --format json

# Built-in smoke fixture verification:
python3 the `scripts/motion_contract_compiler.py` section below --sample --format json
```

### 2. Manual Agent Compilation

When invoked directly within Claude Code or Cursor, provide a shot idea:
> *"Direct this shot: A samurai standing on a mountain peak at dusk. The camera starts behind him and cranes upward into an epic high-angle wide view."*

The skill formats the result:

```markdown
[Camera Instruction]: Mechanical crane jib arm ascending vertically (+2.5m elevation) while tilting downward -30 degrees along central sagittal axis. Linear velocity 0.4m/s.
[Subject Anchor]: Samurai back profile anchored at bottom-center third. Silhouette remains locked and sharp against the setting sun.
[Parallax Mechanics]: High motion differential on flying cherry blossoms in immediate foreground; low differential on mountain ridge; zero parallax on distant cloud layer.
[Terminal Landing]: Settles at high-angle establishing wide shot, locking horizon line at top third.
```

## References & Theoretical Foundations

Detailed cinematography principles, parallax velocity formulation, and diffusion engine mapping are documented in:
- the `references/camera-mechanics.md` section below
- American Cinematographer Manual (10th Ed.), American Society of Cinematographers (ASC).
- Cinematography: Theory and Practice (3rd Ed.), Blain Brown.

## references/camera-mechanics.md (inlined)

# Cinematic Camera Mechanics Reference

## Theoretical Foundations

Camera movement in computer graphics and diffusion video generation relies on principles established in physical cinematography:

1. **American Cinematographer Manual (10th Edition)**, edited by Michael Goi, ASC.
   - Spatial translation along Cartesian coordinates (Dolly $Z$-axis, Truck $X$-axis, Boom/Pedestal $Y$-axis).
   - Angular rotation (Pan yaw, Tilt pitch, Roll barrel rotation).

2. **Cinematography: Theory and Practice (3rd Edition)**, Blain Brown.
   - Parallax dynamics: differential apparent velocity of objects based on inverse square distance from the focal center ($v_{\text{apparent}} \propto 1/d$).
   - Lens compression vs. physical translation: optical zoom changes field of view (FOV) without altering perspective convergence, whereas physical dolly alters convergence angles and relative depth relationships.

3. **Mechanical Damping & Acceleration Curves**:
   - Mechanical cranes and dollies operate with physical inertia, governed by ease-in and ease-out acceleration profiles ($\Delta v / \Delta t$).
   - Steadicam and 3-axis gimbal stabilization dampen high-frequency jitter while preserving low-frequency trajectory vectors.

## Diffusion Engine Mechanics Mapping

Generative video models (Runway Gen-3, Kling, Sora, Luma Dream Machine) do not utilize explicit 3D geometry meshes. They approximate 3D space by learning optical flow gradients across latent video tokens.

To prevent generative warping and morphing artifacts:
- **Anchor Point**: Must fix an unambiguous focal origin coordinate.
- **Velocity Thresholds**: Lateral translations exceeding 1.2 m/s trigger background latent shearing. Stable continuous rates range between 0.3 m/s and 0.8 m/s.
- **Parallax Anchoring**: Foreground occluders must have explicit spatial clearance from background horizon planes.

## scripts/motion_contract_compiler.py (inlined — save as motion_contract_compiler.py to run)

```python
#!/usr/bin/env python3
"""
Motion Contract Compiler
Compiles natural narrative camera movements into a deterministic 7-Slot Camera Motion Contract.
Dependency-free (Python standard library only).
"""

import argparse
import json
import re
import sys

SAMPLE_INTENT = "A lone astronaut walking on Martian red sand at dusk, camera slowly orbits around him while rising"


def parse_args():
    parser = argparse.ArgumentParser(
        description="Compile narrative camera movement into a 7-Slot Motion Contract."
    )
    parser.add_argument(
        "--intent",
        type=str,
        default=None,
        help="Natural language description of the camera movement.",
    )
    parser.add_argument(
        "--mechanism",
        type=str,
        default=None,
        choices=["dolly", "crane", "orbit", "pan", "track"],
        help="Optional override for primary camera mechanical translation type.",
    )
    parser.add_argument(
        "--sample",
        action="store_true",
        help="Run on an embedded sample intent for verification and smoke testing.",
    )
    parser.add_argument(
        "--format",
        type=str,
        default="markdown",
        choices=["markdown", "json"],
        help="Output format (markdown or json).",
    )
    return parser.parse_args()


def detect_mechanism(intent_lower: str, explicit_mechanism: str = None) -> str:
    if explicit_mechanism:
        return explicit_mechanism
    if any(k in intent_lower for k in ["crane", "jib", "rise", "rising", "ascend", "overhead", "high-angle"]):
        return "crane"
    if any(k in intent_lower for k in ["orbit", "circular", "circle", "arc", "revolve", "around"]):
        return "orbit"
    if any(k in intent_lower for k in ["pan", "tilt", "sweep", "rotate", "whip"]):
        return "pan"
    if any(k in intent_lower for k in ["track", "truck", "follow", "lateral", "alongside"]):
        return "track"
    return "dolly"


def detect_velocity(intent_lower: str) -> str:
    if any(k in intent_lower for k in ["slow", "slowly", "gentle", "crawl", "gradual", "subtle"]):
        return "Slow continuous rate (0.25m/s) with 0.8s ease-in and ease-out stabilization"
    if any(k in intent_lower for k in ["fast", "rapid", "rush", "sprint", "whip", "quick", "dynamic"]):
        return "Accelerated dynamic profile (1.2m/s) with 0.3s snap deceleration"
    return "Linear continuous velocity (0.5m/s) with steady-state mechanical damping"


def detect_subject_lock(intent_lower: str) -> str:
    subjects = []
    if any(k in intent_lower for k in ["astronaut", "pilot", "cosmonaut"]):
        subjects.append("Astronaut helmet visor and upper torso")
    elif any(k in intent_lower for k in ["detective", "man", "warrior", "samurai", "character", "woman", "person"]):
        subjects.append("Primary subject eye-line plane and sagittal centerline")
    elif any(k in intent_lower for k in ["car", "vehicle", "ship", "craft"]):
        subjects.append("Vehicle center-chassis bounding box")
    else:
        subjects.append("Primary focal subject center of mass")

    if any(k in intent_lower for k in ["face", "eyes", "eye", "close"]):
        return f"Tight framing lock on {subjects[0]} (ocular axis tracking)"
    return f"Medium bounding-box lock on {subjects[0]} (continuous headroom retention)"


def detect_environmental_response(intent_lower: str) -> str:
    factors = []
    if any(k in intent_lower for k in ["rain", "rainy", "wet", "droplet"]):
        factors.append("dynamic lens droplet refraction and wet surface specular bounce")
    if any(k in intent_lower for k in ["neon", "glow", "cyber", "night"]):
        factors.append("volumetric neon glare streaking and edge rim highlight displacement")
    if any(k in intent_lower for k in ["dust", "sand", "smoke", "fog", "mist"]):
        factors.append("atmospheric depth falloff with particulate light scattering")
    if any(k in intent_lower for k in ["dusk", "sunset", "dawn", "sun"]):
        factors.append("golden-hour oblique shadow elongation and low-angle lens flare")

    if factors:
        return "Active environmental response: " + "; ".join(factors)
    return "Neutral studio-calibrated lighting response with minimal chromatic distortion"


def detect_parallax(mechanism: str, intent_lower: str) -> str:
    if mechanism == "orbit":
        return "Radial 360-degree parallax shift: rapid foreground angular displacement against fixed celestial/horizon anchor"
    if mechanism == "crane":
        return "Vertical planar parallax: progressive ground terrain compression with horizon elevation shift"
    if mechanism == "track":
        return "Lateral multi-plane shearing: foreground elements translate at 3x speed relative to background plate"
    if mechanism == "pan":
        return "Angular rotation parallax: static focal depth plane with zero translation baseline"
    return "Z-axis depth expansion: foreground occluder clearance with exponential scale expansion approaching lens"


def compile_contract(intent: str, mechanism: str = None) -> dict:
    intent_clean = intent.strip() if intent else SAMPLE_INTENT
    intent_lower = intent_clean.lower()

    mech = detect_mechanism(intent_lower, mechanism)
    mech_descriptions = {
        "dolly": "Mechanical dolly track along depth Z-axis (optical axis aligned)",
        "crane": "Vertical mechanical jib crane elevation with synchronized pitch damping",
        "orbit": "Radial orbital arm maintaining fixed radius trajectory around target pivot",
        "pan": "Tripod-mounted fluid head horizontal pan with zero translational baseline",
        "track": "Parallel lateral tracking rail alongside subject locomotion path",
    }

    contract = {
        "anchor_axis": "Origin (0, 0, 0) pinned to subject ground plane contact coordinate",
        "optical_mechanism": mech_descriptions[mech],
        "velocity_profile": detect_velocity(intent_lower),
        "subject_lock": detect_subject_lock(intent_lower),
        "parallax_mechanics": detect_parallax(mech, intent_lower),
        "environmental_response": detect_environmental_response(intent_lower),
        "terminal_landing": f"Stable terminal frame settle locked on {mech} terminal quadrant with depth-of-field freeze",
        "original_intent": intent_clean,
    }
    return contract


def main():
    args = parse_args()

    if args.sample:
        intent = SAMPLE_INTENT
    elif args.intent:
        intent = args.intent
    else:
        # If neither intent nor sample provided, print help or default to sample
        sys.stderr.write("Error: either --intent or --sample is required.\n")
        sys.exit(2)

    contract = compile_contract(intent, args.mechanism)

    if args.format == "json":
        print(json.dumps(contract, indent=2))
    else:
        print("### Compiled 7-Slot Camera Motion Contract\n")
        print(f"**Original Intent**: {contract['original_intent']}\n")
        print(f"- **[Anchor Axis]**: {contract['anchor_axis']}")
        print(f"- **[Optical Mechanism]**: {contract['optical_mechanism']}")
        print(f"- **[Velocity Profile]**: {contract['velocity_profile']}")
        print(f"- **[Subject Lock]**: {contract['subject_lock']}")
        print(f"- **[Parallax Mechanics]**: {contract['parallax_mechanics']}")
        print(f"- **[Environmental Response]**: {contract['environmental_response']}")
        print(f"- **[Terminal Landing]**: {contract['terminal_landing']}")


if __name__ == "__main__":
    main()
```
