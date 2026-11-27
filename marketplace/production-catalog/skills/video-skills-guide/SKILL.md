---
name: video-skills-guide
description: 'Pick the right video skill for the job from a curated list of 561, with end-to-end test results: when no skill is needed at all, which skill is fastest, and which gives a film a look of its own. Use when the user wants a video made and you must choose how to make it.'
---

# Video skills guide

This guide helps you pick how to make a video: with no skill, or with one skill from a curated list of 561 video skills. The facts below come from that list (zhuyansen/awesome-claude-video-skills, data generated 2026-11-26, 561 repositories in 10 groups). The list itself is dedicated to the public domain (CC0 1.0); each listed project keeps its own license. This guide is original text written from the list's facts — the list itself is not bundled here.

## First: does the job need a skill at all?

On 2026-10-11, sixteen skills from the list were each asked to make the same film in a throwaway sandbox: a 15-second promo for a made-up app, five fixed lines of on-screen copy, 1920 by 1080, 30 frames per second, on a machine with no paid video, image or voice models. Claude Code with no skill made the same film too, in 4.4 minutes.

Four things were checked in every file: it plays; it is the length and size asked for; every line of copy can be read in frames sampled twice a second; the picture moves. All sixteen skills passed all four checks, with no line of copy missing and nothing added — and so did the no-skill film. None needed a paid model for this brief.

So for a plain short promo, a skill is not required. A skill earns its place when the user wants one of three things the no-skill film did not give: speed (fastest tested skill: 2.0 minutes), sound (9 of the 16 added it; the no-skill film had none), or a look of its own (10 of the 16 have one by eye; 6 came out close to the no-skill film). If the user asks for none of those, say so and make the film without a skill.

## The ten groups in the list

| Group | Skills | For |
|---|---|---|
| Frameworks & toolkits | 101 | General video tooling and frameworks |
| Promo & demos | 102 | Product promos and demos |
| Explainers | 98 | Explainer and educational films |
| Editing | 68 | Cutting and post-production |
| Shorts & social | 73 | Shorts and social video |
| Avatars | 9 | Digital presenters |
| Stories & animation | 38 | Story films and animation |
| Motion graphics | 41 | Motion design and logos |
| Scripts & learning | 10 | Scripts and learning to make video |
| Music videos | 21 | Music video |

## The sixteen skills tested end to end

Times are for the same 15-second promo brief. "Sound" means the film added sound; "Look" is judged by eye against the no-skill film.

| Skill | Time | Sound | Look |
|---|---|---|---|
| vincentsch/explainroo | 2.0 min | Yes | A look of its own |
| wshuyi/remotion-video-skill | 3.4 min | No | Close to the no-skill film |
| vibe-motion/skills | 4.4 min | Yes | A look of its own |
| remotion-dev/skills | 4.5 min | No | Close to the no-skill film |
| Barty-Bart/motion-graphics | 4.7 min | No | A look of its own |
| digitalsamba/claude-code-video-toolkit | 5.5 min | Yes | Close to the no-skill film |
| diffusionstudio/lottie | 5.6 min | No | Close to the no-skill film |
| hypit-ai/hypit | 6.5 min | Yes | Close to the no-skill film |
| iart-ai/motion-skills | 6.5 min | Yes | A look of its own |
| charlie947/motion-graphics-skills | 7.0 min | Yes | Close to the no-skill film |
| howseen-ai/claude-motion-design | 7.9 min | Yes | A look of its own |
| feitangyuan/onetake | 8.5 min | Yes | A look of its own |
| calesthio/OpenMontage | 8.6 min | No | A look of its own |
| op7418/guizang-product-video-skill | 8.6 min | Yes | A look of its own |
| echris6/motion-video-kit | 21.8 min | No | A look of its own |
| heygen-com/hyperframes | 23.5 min | No | A look of its own |

## The three picks

- **Fastest finished film: vincentsch/explainroo (2.0 min).** Explainer videos and product demos, with a local voice, word timing and a canvas renderer. Pick it when the user wants a finished film fast.
- **One idea running through the film: feitangyuan/onetake (8.5 min).** Motion films that never cut to the next slide: every beat grows out of the one before, one continuous camera. Pick it when the user wants a film with one idea running through it.
- **Build your own design: remotion-dev/skills (4.5 min).** The Remotion team's own skills. Pick it when the user wants to build their own design in Remotion rather than take a finished template.

## How to choose for other jobs

- **Explainer or demo:** start with the Explainers group (98) or the Promo & demos group (102); explainroo is the tested pick.
- **Shorts or social:** start with the Shorts & social group (73).
- **Editing an existing video:** start with the Editing group (68).
- **Avatar or presenter:** start with the Avatars group (9).
- **Story or animation:** start with the Stories & animation group (38); onetake is the tested pick for one continuous idea.
- **Motion graphics or logo:** start with the Motion graphics group (41); remotion-dev/skills is the tested pick for building your own design in Remotion.
- **Music video:** start with the Music videos group (21).
- **Script first:** start with the Scripts & learning group (10).

For any skill beyond the three picks above, read that skill's own description in the list before installing it: the list gives a short description and a star count for each of the 561. Do not install a skill the user did not ask for, and do not claim a skill does something its own description does not say. This guide only helps you choose; the skill you pick is installed from its own source, following that skill's own instructions.
