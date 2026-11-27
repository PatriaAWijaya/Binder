# BINDER team launch catalog

Version v7 contains 153 Skills and 27 Agents. The 60 egm and pstack skills are now individual entries in their own category groups; the two packs are gone. Four Skills and four Agents are featured on first publication. All entries show the public BINDER logo as their creator badge, use the publisher **BINDER**, and start with zero installs. An Agent's `routines` in `catalog.json` use the Marketplace routine shape, and the build checks them as the account service does. The schedules use the installer's timezone.

Each Agent has one job and a named result, in its title. Its instructions name two input paths (a tool such as the browser, an installed plugin or the repository; else pasted or uploaded material), one approval gate, the evidence each claim needs, a fixed rubric for judgment work, and the adjacent work that belongs to another Agent. Agents with a routine install it active. A routine first reads its saved setup. With no setup, the first run sends one short setup request and later runs stay quiet; a run with nothing new calls `routine_no_update` and sends no message. Dr. Eggbot's two healthchecks still install paused. State that an Agent keeps, such as a saved site address or a care log, goes in a shared data table named for what it holds, on the user's computer.

The Skills work from supplied material and available tools; they do not assume a connected inbox, CRM, ad account, or phone service. The `pstack-*` skills are the exception: they are the upstream text, unchanged in substance, and some of them use MCP servers, connectors or web links when the agent has them.

## Review locally

```sh
bun run api:migrate:local
bun run marketplace:seed:local
bun run dev --isolated
```

Reuse the dev app if it is already running. Open Marketplace and search **BINDER** in Skills or Agents. Local seeding adds approved catalog records to this worktree's local account database and bundles to its local preview bucket. It does not reset the Electron profile, erase other listings, or create local Agents. Install an Agent from Marketplace to use it.

## Prepare and publish

```sh
bun run marketplace:build
bun run marketplace:publish:production
```

The build writes deterministic ZIP bundles, one SVG icon per Skill, manifests, notices, and checksums to `out/marketplace-production/v7`. A Skill icon is the artwork of its category, so a listing reads as a set; the mark uses paths, not emoji, because a reader's computer may not carry the font. The publish command without flags is an offline dry run. Review the catalog and ensure the account database has migrations through `0019_marketplace_presentation.sql` before production publication.

To publish after review, authenticate Wrangler for the production account and provide `SKILLS_ADMIN_TOKEN` through the environment, then run:

```sh
bun run marketplace:publish:production -- --apply --confirm-production
```

The publisher verifies the production admin credential before writing, uploads immutable bundle and icon keys, then inserts approved Skills and Agents with their exact skill-version dependencies. It does not go through community submission limits or pending review. `--local --apply` targets only local storage; mixing local and production flags is rejected.

## Repeating and updating

Stable IDs prevent duplicate listings. Repeating the same version preserves install counts and any existing Featured choice. A seed for an older version cannot move an approved listing back from a newer version. Existing bundle versions remain available to installed Agents.

After a version has been seeded or published, increase `catalogVersion` before changing its content. Content hashes are part of immutable version IDs; changing content while reusing a numeric version intentionally fails the database uniqueness constraint. Each Agent snapshot pins its Skill versions. Existing local installations update only through the normal Marketplace update action.

## Retiring an Agent

Move the slug from `agents` to `retired.agents` in `catalog.json` and increase `catalogVersion`. The build fails when a slug is in both lists. The publisher sets the listing's approved version to none and clears Featured, so Marketplace no longer shows it and offers no update for it. Its versions and bundles stay, and installed copies keep working as local Agents. To list the slug again, move it back to `agents`; the next publication approves its new version. The publisher sets Featured only when it creates a listing, so set Featured again with `PATCH /v1/marketplace/agents/admin/featured/<id>`.

v4 retires `product-design-lead`, `communications-partner`, `meeting-assistant`, `account-research-partner`, `outreach-writer` and `operations-planner`. Their jobs moved to Design Critic and Prototype Builder, Copy Editor, Chief of Staff, Prospect Researcher, and Ops Digest. The other v3 Agents keep their slugs with a new name, so their installs get the normal update offer.

Do not use the separate `skills:seed`, `agents:seed`, or `dev:seed` demo scripts to populate production. They serve development fixtures, not this launch catalog.

## Agents

| Agent | Slug | Category | Result | Skills | Routines |
| --- | --- | --- | --- | --- | --- |
| Change Reviewer ★ | `code-review-partner` | coding | Bugs that will break, with trigger and fix — before you merge | `change-review`, `secure-code-guidance` | — |
| Bug Fixer | `debugging-partner` | coding | From a bug report to a fix that is proven on the original failure | `bug-triage`, `change-review` | — |
| Security Reviewer | `application-security-reviewer` | coding | Security risks ranked by impact, each with code evidence and a fix | `secure-code-guidance`, `repository-threat-model` | — |
| QA Tester | `qa-tester` | coding | Pass or fail for a release, with screenshots and repro steps | `acceptance-check`, `bug-triage` | weekdays 09:00 |
| PR Shepherd | `pr-shepherd` | coding | Open pull requests kept moving to green; you only decide what to merge | `pr-follow-up`, `change-review` | weekdays 10:00; weekdays 15:00 |
| Skill Smith | `skill-smith` | automation | An API or a repeated task turned into a tested BINDER skill | `api-skill-builder` | — |
| Scope Writer ★ | `project-partner` | productivity | A dated scope with what is in, what is out and how done is measured; work waits for your approval | `project-plan`, `decision-quality-check` | — |
| Prototype Builder | `prototype-builder` | design | A clickable prototype of your idea, with click-path screenshots and a short video; published only when you say | `prototype-build`, `distinctive-frontend-design` | — |
| Launch Coordinator ★ | `launch-coordinator` | productivity | Release notes from merged work and a launch checklist with owners and checks, kept as a draft | `launch-notes`, `project-plan` | — |
| Design Critic | `design-critic` | design | Ranked, concrete fixes for a screen from a screenshot, a live page or a Figma frame; never edits your files | `interface-critique` | — |
| Accessibility Desk | `accessibility-desk` | design | Copyable alt text for your images and a page audit with WCAG 2.2 criteria and evidence for each finding | `alt-text`, `accessibility-audit` | — |
| Handoff Spec Writer | `handoff-spec-writer` | design | A build spec from a design frame, with components, tokens, states and every value that drifts from the system | `build-spec`, `interface-critique` | — |
| Copy Editor | `copy-editor` | documents | Your draft in your own voice, with a change log that gives the reason for each edit | `voice-edit` | — |
| Search Content Planner | `search-content-planner` | documents | Writer-ready briefs for search results and AI answers, from your keywords or Search Console | `search-content-brief`, `competitor-comparison` | — |
| Campaign Analyst | `campaign-analyst` | data-analytics | What drove the change in your campaign results, and the next 1 to 3 experiments to run | `campaign-analysis`, `data-quality-review` | Mondays 09:00 |
| Prospect Researcher | `prospect-researcher` | research | Companies that match your ideal customer, with evidence and a first message to each; nothing sends | `account-brief`, `outreach-draft`, `evidence-brief` | — |
| Call Coach | `call-coach` | other | A scored sales call with quoted evidence and the top 3 fixes for the next call | `call-scorecard` | — |
| Research Desk ★ | `research-analyst` | research | Sourced, dated answers with facts kept apart from inference | `evidence-brief`, `competitor-comparison` | — |
| Support Reply Desk | `customer-support-partner` | documents | A customer reply draft, an internal note, and a complete escalation when one is needed | `support-reply`, `bug-triage` | — |
| Interview Coordinator | `hiring-partner` | other | Interview loops with prep packs, anchored scorecards and an evidence-only debrief | `hiring-scorecard`, `meeting-actions` | — |
| Chief of Staff | `chief-of-staff` | productivity | A one-screen morning brief: meetings with prep, commitments due, replies waiting | `daily-brief`, `meeting-actions` | weekdays 08:00 |
| Spend Auditor | `spend-auditor` | data-analytics | Unused seats, duplicates and near renewals in your software spend, each with evidence and the saving | `spend-audit`, `data-quality-review` | day 1 of each month 09:00 |
| Request Triage Desk | `request-triage-desk` | automation | Yes, maybe or no for each event, sponsorship or speaking request, with scores and a reply draft | `request-scoring` | — |
| Ops Digest | `ops-digest` | automation | A Friday digest of overdue, due, done and new operations items | `workflow-playbook` | Fridays 15:00 |
| Home Care Log | `home-care-log` | other | A private care log for plants, pets and filters, with a weekend due list | `care-log` | Saturdays 09:00 |
| Bill Tracker | `bill-tracker` | other | Recurring charges, price changes and renewals from your statements, with the statement lines | `recurring-charges` | Mondays 09:15 |
| Dr. Eggbot | `dr-eggbot` | automation | Designs focused agents, skills and routines | `agent-designer`, `eggbot-getting-started`, `routine-healthcheck`, `agent-chat-healthcheck`, `working-with-teammate-agents`, the 52 `pstack-*` skills | weekdays 08:44 (paused); Mondays 08:49 (paused) |

## Skills

| Skill | Category | Source |
| --- | --- | --- |
| [secure-code-guidance](skills/secure-code-guidance/SKILL.md) | coding | openai |
| [repository-threat-model](skills/repository-threat-model/SKILL.md) | coding | openai |
| [distinctive-frontend-design](skills/distinctive-frontend-design/SKILL.md) | design | anthropic |
| [internal-communications](skills/internal-communications/SKILL.md) | documents | anthropic |
| [decision-quality-check](skills/decision-quality-check/SKILL.md) | productivity | anthropic |
| [change-review ★](skills/change-review/SKILL.md) | coding | openbot |
| [bug-triage](skills/bug-triage/SKILL.md) | coding | openbot |
| [interface-critique](skills/interface-critique/SKILL.md) | design | openbot |
| [evidence-brief ★](skills/evidence-brief/SKILL.md) | research | openbot |
| [competitor-comparison](skills/competitor-comparison/SKILL.md) | research | openbot |
| [launch-notes ★](skills/launch-notes/SKILL.md) | documents | openbot |
| [meeting-actions ★](skills/meeting-actions/SKILL.md) | productivity | openbot |
| [project-plan](skills/project-plan/SKILL.md) | productivity | openbot |
| [support-reply](skills/support-reply/SKILL.md) | documents | openbot |
| [account-brief](skills/account-brief/SKILL.md) | research | openbot |
| [outreach-draft](skills/outreach-draft/SKILL.md) | documents | openbot |
| [campaign-analysis](skills/campaign-analysis/SKILL.md) | data-analytics | openbot |
| [data-quality-review](skills/data-quality-review/SKILL.md) | data-analytics | openbot |
| [workflow-playbook](skills/workflow-playbook/SKILL.md) | automation | openbot |
| [hiring-scorecard](skills/hiring-scorecard/SKILL.md) | other | openbot |
| [acceptance-check](skills/acceptance-check/SKILL.md) | coding | openbot |
| [pr-follow-up](skills/pr-follow-up/SKILL.md) | coding | openbot |
| [api-skill-builder](skills/api-skill-builder/SKILL.md) | automation | openbot |
| [prototype-build](skills/prototype-build/SKILL.md) | design | openbot |
| [alt-text](skills/alt-text/SKILL.md) | design | openbot |
| [accessibility-audit](skills/accessibility-audit/SKILL.md) | design | openbot |
| [build-spec](skills/build-spec/SKILL.md) | design | openbot |
| [voice-edit](skills/voice-edit/SKILL.md) | documents | openbot |
| [search-content-brief](skills/search-content-brief/SKILL.md) | documents | openbot |
| [call-scorecard](skills/call-scorecard/SKILL.md) | other | openbot |
| [daily-brief](skills/daily-brief/SKILL.md) | productivity | openbot |
| [spend-audit](skills/spend-audit/SKILL.md) | data-analytics | openbot |
| [request-scoring](skills/request-scoring/SKILL.md) | automation | openbot |
| [care-log](skills/care-log/SKILL.md) | other | openbot |
| [recurring-charges](skills/recurring-charges/SKILL.md) | other | openbot |
| [agent-designer](skills/agent-designer/SKILL.md) | automation | openbot |
| [eggbot-getting-started](skills/eggbot-getting-started/SKILL.md) | automation | openbot |
| [routine-healthcheck](skills/routine-healthcheck/SKILL.md) | automation | openbot |
| [agent-chat-healthcheck](skills/agent-chat-healthcheck/SKILL.md) | automation | openbot |
| [working-with-teammate-agents](skills/working-with-teammate-agents/SKILL.md) | automation | openbot |
| [rust-anything](skills/rust-anything/SKILL.md) | coding | rust-anything |
| [a2ui](skills/a2ui/SKILL.md) | coding | a2ui |
| [reverse-engineer-anything](skills/reverse-engineer-anything/SKILL.md) | coding | rea |
| [video-skills-guide](skills/video-skills-guide/SKILL.md) | design | openbot |
| [video-shotcraft](skills/video-shotcraft/SKILL.md) | design | video-shotcraft |
| [remotion-motion-graphics](skills/remotion-motion-graphics/SKILL.md) | design | claude-remotion-skill |
| [egm-bootstrap](skills/egm-bootstrap/SKILL.md) | productivity | egm |
| [egm-brainstorm](skills/egm-brainstorm/SKILL.md) | productivity | egm |
| [egm-draft](skills/egm-draft/SKILL.md) | documents | egm |
| [egm-drift-report](skills/egm-drift-report/SKILL.md) | research | egm |
| [egm-lite](skills/egm-lite/SKILL.md) | productivity | egm |
| [egm-resolve](skills/egm-resolve/SKILL.md) | productivity | egm |
| [egm-review](skills/egm-review/SKILL.md) | documents | egm |
| [egm-review-loop](skills/egm-review-loop/SKILL.md) | productivity | egm |
| [pstack-architect](skills/pstack-architect/SKILL.md) | coding | cursor |
| [pstack-arena](skills/pstack-arena/SKILL.md) | coding | cursor |
| [pstack-automate-me](skills/pstack-automate-me/SKILL.md) | automation | cursor |
| [pstack-benchmark-checklist](skills/pstack-benchmark-checklist/SKILL.md) | data-analytics | cursor |
| [pstack-blast-radius](skills/pstack-blast-radius/SKILL.md) | coding | cursor |
| [pstack-bro](skills/pstack-bro/SKILL.md) | productivity | cursor |
| [pstack-correct](skills/pstack-correct/SKILL.md) | coding | cursor |
| [pstack-create-verification-skill](skills/pstack-create-verification-skill/SKILL.md) | coding | cursor |
| [pstack-figure-it-out](skills/pstack-figure-it-out/SKILL.md) | coding | cursor |
| [pstack-how](skills/pstack-how/SKILL.md) | productivity | cursor |
| [pstack-interrogate](skills/pstack-interrogate/SKILL.md) | coding | cursor |
| [pstack-ketchup](skills/pstack-ketchup/SKILL.md) | productivity | cursor |
| [pstack-maintain-verification-skill](skills/pstack-maintain-verification-skill/SKILL.md) | coding | cursor |
| [pstack-make-bot-ui](skills/pstack-make-bot-ui/SKILL.md) | design | cursor |
| [pstack-no-comments](skills/pstack-no-comments/SKILL.md) | coding | cursor |
| [pstack-poteto-help](skills/pstack-poteto-help/SKILL.md) | productivity | cursor |
| [pstack-poteto-mode](skills/pstack-poteto-mode/SKILL.md) | productivity | cursor |
| [pstack-principle-attack-the-premise](skills/pstack-principle-attack-the-premise/SKILL.md) | coding | cursor |
| [pstack-principle-boundary-discipline](skills/pstack-principle-boundary-discipline/SKILL.md) | coding | cursor |
| [pstack-principle-build-the-lever](skills/pstack-principle-build-the-lever/SKILL.md) | coding | cursor |
| [pstack-principle-encode-lessons-in-structure](skills/pstack-principle-encode-lessons-in-structure/SKILL.md) | coding | cursor |
| [pstack-principle-exhaust-the-design-space](skills/pstack-principle-exhaust-the-design-space/SKILL.md) | coding | cursor |
| [pstack-principle-experience-first](skills/pstack-principle-experience-first/SKILL.md) | coding | cursor |
| [pstack-principle-explain-the-number](skills/pstack-principle-explain-the-number/SKILL.md) | coding | cursor |
| [pstack-principle-fix-root-causes](skills/pstack-principle-fix-root-causes/SKILL.md) | coding | cursor |
| [pstack-principle-foundational-thinking](skills/pstack-principle-foundational-thinking/SKILL.md) | coding | cursor |
| [pstack-principle-guard-the-context-window](skills/pstack-principle-guard-the-context-window/SKILL.md) | coding | cursor |
| [pstack-principle-laziness-protocol](skills/pstack-principle-laziness-protocol/SKILL.md) | coding | cursor |
| [pstack-principle-make-operations-idempotent](skills/pstack-principle-make-operations-idempotent/SKILL.md) | coding | cursor |
| [pstack-principle-migrate-callers-then-delete-legacy-apis](skills/pstack-principle-migrate-callers-then-delete-legacy-apis/SKILL.md) | coding | cursor |
| [pstack-principle-minimize-reader-load](skills/pstack-principle-minimize-reader-load/SKILL.md) | coding | cursor |
| [pstack-principle-model-the-domain](skills/pstack-principle-model-the-domain/SKILL.md) | coding | cursor |
| [pstack-principle-never-block-on-the-human](skills/pstack-principle-never-block-on-the-human/SKILL.md) | coding | cursor |
| [pstack-principle-outcome-oriented-execution](skills/pstack-principle-outcome-oriented-execution/SKILL.md) | coding | cursor |
| [pstack-principle-prove-it-works](skills/pstack-principle-prove-it-works/SKILL.md) | coding | cursor |
| [pstack-principle-redesign-from-first-principles](skills/pstack-principle-redesign-from-first-principles/SKILL.md) | coding | cursor |
| [pstack-principle-separate-before-serializing-shared-state](skills/pstack-principle-separate-before-serializing-shared-state/SKILL.md) | coding | cursor |
| [pstack-principle-sequence-verifiable-units](skills/pstack-principle-sequence-verifiable-units/SKILL.md) | coding | cursor |
| [pstack-principle-subtract-before-you-add](skills/pstack-principle-subtract-before-you-add/SKILL.md) | coding | cursor |
| [pstack-principle-test-behavior-not-implementation](skills/pstack-principle-test-behavior-not-implementation/SKILL.md) | coding | cursor |
| [pstack-principle-type-system-discipline](skills/pstack-principle-type-system-discipline/SKILL.md) | coding | cursor |
| [pstack-recall](skills/pstack-recall/SKILL.md) | productivity | cursor |
| [pstack-reflect](skills/pstack-reflect/SKILL.md) | productivity | cursor |
| [pstack-setup-pstack](skills/pstack-setup-pstack/SKILL.md) | automation | cursor |
| [pstack-show-me-your-work](skills/pstack-show-me-your-work/SKILL.md) | productivity | cursor |
| [pstack-swarm](skills/pstack-swarm/SKILL.md) | automation | cursor |
| [pstack-tdd](skills/pstack-tdd/SKILL.md) | coding | cursor |
| [pstack-teach](skills/pstack-teach/SKILL.md) | documents | cursor |
| [pstack-technical-writing](skills/pstack-technical-writing/SKILL.md) | documents | cursor |
| [pstack-typescript-best-practices](skills/pstack-typescript-best-practices/SKILL.md) | coding | cursor |
| [pstack-unslop](skills/pstack-unslop/SKILL.md) | documents | cursor |
| [pstack-why](skills/pstack-why/SKILL.md) | productivity | cursor |
| [audience-growth-tracker-sms](skills/audience-growth-tracker-sms/SKILL.md) | data-analytics | social-media-skills |
| [caption-writer-sms](skills/caption-writer-sms/SKILL.md) | documents | social-media-skills |
| [carousel-writer-sms](skills/carousel-writer-sms/SKILL.md) | documents | social-media-skills |
| [content-calendar-sms](skills/content-calendar-sms/SKILL.md) | productivity | social-media-skills |
| [content-pattern-analyzer-sms](skills/content-pattern-analyzer-sms/SKILL.md) | data-analytics | social-media-skills |
| [content-repurposer-sms](skills/content-repurposer-sms/SKILL.md) | documents | social-media-skills |
| [content-strategy-sms](skills/content-strategy-sms/SKILL.md) | productivity | social-media-skills |
| [hook-writer-sms](skills/hook-writer-sms/SKILL.md) | documents | social-media-skills |
| [optimization-advisor-sms](skills/optimization-advisor-sms/SKILL.md) | data-analytics | social-media-skills |
| [performance-analyzer-sms](skills/performance-analyzer-sms/SKILL.md) | data-analytics | social-media-skills |
| [platform-strategy-sms](skills/platform-strategy-sms/SKILL.md) | productivity | social-media-skills |
| [post-writer-sms](skills/post-writer-sms/SKILL.md) | documents | social-media-skills |
| [social-media-context-sms](skills/social-media-context-sms/SKILL.md) | productivity | social-media-skills |
| [thread-writer-sms](skills/thread-writer-sms/SKILL.md) | documents | social-media-skills |
| [be-a-journalist](skills/be-a-journalist/SKILL.md) | documents | storyskills |
| [geo-ai-search](skills/geo-ai-search/SKILL.md) | research | storyskills |
| [seo-meta-titles](skills/seo-meta-titles/SKILL.md) | documents | storyskills |
| [story-grader](skills/story-grader/SKILL.md) | documents | storyskills |
| [story-to-page](skills/story-to-page/SKILL.md) | design | storyskills |
| [teach-story](skills/teach-story/SKILL.md) | documents | storyskills |
| [carousel-narratives](skills/carousel-narratives/SKILL.md) | documents | storytelling-skills |
| [channel-formula](skills/channel-formula/SKILL.md) | data-analytics | storytelling-skills |
| [email-hooks](skills/email-hooks/SKILL.md) | documents | storytelling-skills |
| [long-form-youtube](skills/long-form-youtube/SKILL.md) | documents | storytelling-skills |
| [retention-audit](skills/retention-audit/SKILL.md) | data-analytics | storytelling-skills |
| [storytelling-hooks](skills/storytelling-hooks/SKILL.md) | documents | storytelling-skills |
| [titles-and-thumbnails](skills/titles-and-thumbnails/SKILL.md) | documents | storytelling-skills |
| [wireframe-reviewer](skills/wireframe-reviewer/SKILL.md) | design | storytelling-skills |
| [wireframe-writer](skills/wireframe-writer/SKILL.md) | design | storytelling-skills |
| [nonprofit-development-director](skills/nonprofit-development-director/SKILL.md) | productivity | nonprofit-team-skills |
| [nonprofit-executive-director](skills/nonprofit-executive-director/SKILL.md) | productivity | nonprofit-team-skills |
| [nonprofit-finance-compliance](skills/nonprofit-finance-compliance/SKILL.md) | data-analytics | nonprofit-team-skills |
| [nonprofit-grants-manager](skills/nonprofit-grants-manager/SKILL.md) | documents | nonprofit-team-skills |
| [nonprofit-marketing-storytelling](skills/nonprofit-marketing-storytelling/SKILL.md) | documents | nonprofit-team-skills |
| [nonprofit-programs-impact](skills/nonprofit-programs-impact/SKILL.md) | productivity | nonprofit-team-skills |
| [nonprofit-vibe-coder](skills/nonprofit-vibe-coder/SKILL.md) | coding | nonprofit-team-skills |
| [nonprofit-volunteer-community](skills/nonprofit-volunteer-community/SKILL.md) | productivity | nonprofit-team-skills |
| [brand-storytelling](skills/brand-storytelling/SKILL.md) | documents | marketing-agent-skills |
| [build-multilanding](skills/build-multilanding/SKILL.md) | design | marketing-agent-skills |
| [business-roi](skills/business-roi/SKILL.md) | productivity | marketing-agent-skills |
| [emotional-brand-video](skills/emotional-brand-video/SKILL.md) | design | marketing-agent-skills |
| [faq-hub](skills/faq-hub/SKILL.md) | documents | marketing-agent-skills |
| [seo-optimization](skills/seo-optimization/SKILL.md) | documents | marketing-agent-skills |
| [video-animatic](skills/video-animatic/SKILL.md) | design | claude-skills |
| [video-beat-board](skills/video-beat-board/SKILL.md) | design | claude-skills |
| [video-conform](skills/video-conform/SKILL.md) | design | claude-skills |
| [video-director](skills/video-director/SKILL.md) | design | claude-skills |

★ Featured on first publication. Existing Featured settings are preserved on reruns.

## Attribution

The 36 original BINDER team Skills use the repository PolyForm Noncommercial 1.0.0 license. The five existing adapted Skills retain their pinned OpenAI or Anthropic source attribution and Apache-2.0 license. The adapted Skills from the newer providers keep their pinned upstream attribution: MIT for rust-anything, reverse-engineer-anything, claude-remotion-skill, social-media-skills, storyskills, storytelling-skills, nonprofit-team-skills, marketing-agent-skills, claude-skills and the 52 pstack skills, Apache-2.0 for a2ui, video-shotcraft and the 8 egm skills. Each generated bundle contains the applicable LICENSE.txt and NOTICE.txt; the build also produces UPSTREAM_NOTICES.md.

`bundles/egm/` held a copy of the `skills/` and `agents/` of the Elephant & Goldfish Model plugin by Google from the pinned `google/elephant-goldfish-model` commit, under the Apache License 2.0, except the `agents/openai.yaml` harness config in each skill folder, which is not included. In v6 it was a pack in `catalog.json`: the build published it as the one Skill `egm`. In v7 the pack is gone: the 8 skills are individual entries in `skills/egm-<name>/`, each with its own LICENSE.txt (Apache-2.0) and NOTICE.txt. The staged text keeps the v6 pack treatment: links, `/<name>` commands and `<name>` mentions of other egm skills read `egm-<name>`, `disable-model-invocation` is removed so `$egm-<name>` works with every provider, a skill that names a subagent carries `agents/` inlined, and links to files that no skill installs go to the pinned commit. To update them, copy the new upstream `skills/` and `agents/`, update the pinned commit in `catalog.json`, and increase `catalogVersion`.

`bundles/pstack/` held an unchanged copy of the `skills/` and `agents/` of the pstack plugin by Lauren Tan from the pinned `cursor/plugins` commit, under the MIT License. In v6 it was a pack in `catalog.json`: the build published it as the one Skill `pstack`. In v7 the pack is gone: the 52 skills are individual entries in `skills/pstack-<name>/`, each with its own LICENSE.txt (MIT) and NOTICE.txt. The staged text keeps the v6 pack treatment: links, `/<name>` commands and `<name>` mentions of other pstack skills read `pstack-<name>`, `disable-model-invocation` is removed so `$pstack-<name>` works with every provider, a skill that names a subagent carries `agents/` inlined, and links to files that no skill installs go to the pinned commit. To update them, copy the new upstream `skills/` and `agents/`, update the pinned commit in `catalog.json`, and increase `catalogVersion`.
