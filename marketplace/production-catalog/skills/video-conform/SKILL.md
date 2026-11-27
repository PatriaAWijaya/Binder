---
name: video-conform
description: 'Use when finishing a video for delivery - mix voice-over and music, normalize loudness, add or burn in captions, and export a checked MP4 that plays everywhere. conform.py builds the ffmpeg command, then fails the export if duration or loudness misses its target.'
argument-hint: "[render.json | video.mp4] [--vo file] [--music file]"
license: MIT
metadata:
  version: 1.0.0
  build_pattern: "One ffmpeg command (H.264/yuv420p/+faststart, AAC 48 kHz, loudnorm to a named target, -1 dBTP), SRT from the scene's VO lines, post-encode QC on duration and integrated loudness"
  distinct_from: "video-animatic (makes the picture); video-content-strategist (platform strategy)"
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined
further down as a section with the same name — read that section when the text
says to read the file. Nothing was removed; only the file references were
rewritten to point at the sections.

Inlined files:
- `references/delivery_specs.md`

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.

- `scripts/conform.py` — EXCLUDED by static audit: shells out via subprocess (external binaries). The staging rule allows inline only for scripts with no shell/subprocess access. The skill text still describes the workflow; run the step from the upstream repo if you need this script.

# Video Conform

> **Portability:** one stdlib script driving ffmpeg. Without `--run` it only prints the plan and command.

Conform is where a good cut gets rejected: wrong loudness, music drowning the
voice, no captions, a file that will not play on a phone. The script makes one
ffmpeg pass and then checks the result instead of trusting it.

## Workflow

```bash
C=the `scripts/conform.py` script (NOT bundled — see the note on excluded files below)
python3 $C --render film/frames/render.json --scene film/scene.json --vo film/vo.wav --music film/bed.mp3 --out film/final.mp4      # plan
python3 $C --render film/frames/render.json --scene film/scene.json --vo film/vo.wav --music film/bed.mp3 --out film/final.mp4 --run
python3 $C --video film/cut.mp4 --scene film/scene.json --loudness music --burn-captions --out film/final.mp4 --run
```

| Target (`--loudness`) | Integrated | True peak | Source |
|---|---|---|---|
| `speech` (default) | -18 LUFS | -1 dBTP | AES TD1008, speech and mixed content |
| `music` | -16 LUFS | -1 dBTP | AES TD1008, music |
| `broadcast` | -23 LUFS | -1 dBTP | EBU R 128 |

Music is mixed about 12 dB under the voice. `captions.srt` is always written
when a scene is given (two lines of up to 42 characters per cue; a long voice-over line is split
into several cues across its shot, never cut);
`--burn-captions` also draws them in, which most social feeds need because
they autoplay muted.

QC after encode: duration within one frame of the scene and loudness within
1 LU of the target. Loudness is single-pass `loudnorm`, which lands within
1 LU on clips of about 5 s and longer; on very short stings measure and re-run
rather than widening the gate. A voice-over longer than the picture is warned
about, and a render with missing frames is refused. A miss is exit 4; fix the input (a clipped VO, a silent
track) rather than re-running until it passes.

## Delivery checklist

- [ ] the `scripts/conform.py` script (NOT bundled — see the note on excluded files below) PASS on the final file
- [ ] Captions present (sidecar or burned)
- [ ] Generated footage labelled as AI-generated where published
- [ ] One file per aspect: re-render the scene with `--aspect`, then conform each

See the `references/delivery_specs.md` section below for sources.

## references/delivery_specs.md (inlined)

# Delivery specs: what conform.py targets and why

| Setting | Value | Source | Confidence |
|---|---|---|---|
| Broadcast loudness | -23.0 LUFS integrated, ±0.5 LU | EBU R 128 (2014), tech.ebu.ch/docs/r/r128-2014.pdf | 🟢 |
| True-peak ceiling | -1 dBTP | EBU R 128 (2014) | 🟢 |
| Streaming speech / mixed content | -18 LUFS | AES TD1008 (2021), summarized at productionadvice.co.uk/td1008/ | 🟢 |
| Streaming music | -16 LUFS | AES TD1008 (2021) | 🟢 |
| Loudness measurement | ITU-R BS.1770 / EBU Tech 3341 meter (ffmpeg `ebur128`, `loudnorm`) | ffmpeg-filters documentation, ffmpeg.org/ffmpeg-filters.html | 🟢 |
| Video codec | H.264, `yuv420p`, `+faststart` | FFmpeg H.264 encoding guide (trac.ffmpeg.org/wiki/Encode/H.264): yuv420p for player compatibility, faststart for progressive playback | 🟢 |
| Captions | SRT sidecar, max two lines of 42 characters | common subtitle practice (BBC subtitle guidelines use two-line blocks); 42 is a widely used line limit | 🟡 |

Platforms normalize loudness on playback and do not all publish their target.
Mastering to a published recommendation (AES TD1008 for streaming, EBU R 128
for broadcast) is safer than chasing an unofficial platform number.

`loudnorm` in single-pass mode is an approximation; the QC step measures the
result with `ebur128` and fails the export if it lands more than 1 LU off. If
it does, the usual cause is a VO with clipped peaks or long silences.

## Sources

- EBU R 128 (2014), Loudness normalisation and permitted maximum level of audio signals
- AES TD1008 (2021), Recommendations for Loudness of Internet Audio Streaming and On-Demand Distribution
- ITU-R BS.1770, Algorithms to measure audio programme loudness and true-peak audio level
- FFmpeg filters documentation: loudnorm, ebur128, subtitles
- FFmpeg wiki, Encode/H.264
- BBC R&D, "How fast should subtitles be?" (2015), for caption pacing
