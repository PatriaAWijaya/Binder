# BINDER team launch catalog

Version v9 contains 936 Skills and 27 Agents. The 60 egm and pstack skills are now individual entries in their own category groups; the two packs are gone. Four Skills and four Agents are featured on first publication. All entries show the public BINDER logo as their creator badge, use the publisher **BINDER**, and start with zero installs. An Agent's `routines` in `catalog.json` use the Marketplace routine shape, and the build checks them as the account service does. The schedules use the installer's timezone.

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

The build writes deterministic ZIP bundles, one SVG icon per Skill, manifests, notices, and checksums to `out/marketplace-production/v9`. A Skill icon is the artwork of its category, so a listing reads as a set; the mark uses paths, not emoji, because a reader's computer may not carry the font. The publish command without flags is an offline dry run. Review the catalog and ensure the account database has migrations through `0019_marketplace_presentation.sql` before production publication.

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
| [change-review](skills/change-review/SKILL.md) ★ | coding | openbot |
| [bug-triage](skills/bug-triage/SKILL.md) | coding | openbot |
| [interface-critique](skills/interface-critique/SKILL.md) | design | openbot |
| [evidence-brief](skills/evidence-brief/SKILL.md) ★ | research | openbot |
| [competitor-comparison](skills/competitor-comparison/SKILL.md) | research | openbot |
| [launch-notes](skills/launch-notes/SKILL.md) ★ | documents | openbot |
| [meeting-actions](skills/meeting-actions/SKILL.md) ★ | productivity | openbot |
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
| [pstack-principle-attack-the-premise](skills/pstack-principle-attack-the-premise/SKILL.md) | coding | cursor |
| [pstack-principle-boundary-discipline](skills/pstack-principle-boundary-discipline/SKILL.md) | coding | cursor |
| [pstack-principle-build-the-lever](skills/pstack-principle-build-the-lever/SKILL.md) | coding | cursor |
| [pstack-principle-experience-first](skills/pstack-principle-experience-first/SKILL.md) | coding | cursor |
| [pstack-principle-explain-the-number](skills/pstack-principle-explain-the-number/SKILL.md) | coding | cursor |
| [pstack-principle-fix-root-causes](skills/pstack-principle-fix-root-causes/SKILL.md) | coding | cursor |
| [pstack-principle-foundational-thinking](skills/pstack-principle-foundational-thinking/SKILL.md) | coding | cursor |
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
| [content-calendar-sms](skills/content-calendar-sms/SKILL.md) | productivity | social-media-skills |
| [content-repurposer-sms](skills/content-repurposer-sms/SKILL.md) | documents | social-media-skills |
| [content-strategy-sms](skills/content-strategy-sms/SKILL.md) | productivity | social-media-skills |
| [optimization-advisor-sms](skills/optimization-advisor-sms/SKILL.md) | data-analytics | social-media-skills |
| [platform-strategy-sms](skills/platform-strategy-sms/SKILL.md) | productivity | social-media-skills |
| [social-media-context-sms](skills/social-media-context-sms/SKILL.md) | productivity | social-media-skills |
| [be-a-journalist](skills/be-a-journalist/SKILL.md) | documents | storyskills |
| [geo-ai-search](skills/geo-ai-search/SKILL.md) | research | storyskills |
| [seo-meta-titles](skills/seo-meta-titles/SKILL.md) | documents | storyskills |
| [story-grader](skills/story-grader/SKILL.md) | documents | storyskills |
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
| [video-animatic](skills/video-animatic/SKILL.md) | design | claude-skills |
| [video-beat-board](skills/video-beat-board/SKILL.md) | design | claude-skills |
| [video-conform](skills/video-conform/SKILL.md) | design | claude-skills |
| [ab-test-setup](skills/ab-test-setup/SKILL.md) | productivity | claude-skills |
| [access-lifecycle](skills/access-lifecycle/SKILL.md) | other | claude-skills |
| [ad-creative](skills/ad-creative/SKILL.md) | productivity | claude-skills |
| [adversarial-reviewer](skills/adversarial-reviewer/SKILL.md) | coding | claude-skills |
| [aeo](skills/aeo/SKILL.md) | productivity | claude-skills |
| [agent-decision-receipts](skills/agent-decision-receipts/SKILL.md) | other | claude-skills |
| [agent-harness](skills/agent-harness/SKILL.md) | automation | claude-skills |
| [agent-protocol](skills/agent-protocol/SKILL.md) | other | claude-skills |
| [agent-run-forensics](skills/agent-run-forensics/SKILL.md) | coding | claude-skills |
| [agent-workflow-designer](skills/agent-workflow-designer/SKILL.md) | automation | claude-skills |
| [agile-product-owner](skills/agile-product-owner/SKILL.md) | productivity | claude-skills |
| [ai-decision-authority](skills/ai-decision-authority/SKILL.md) | other | claude-skills |
| [ai-security](skills/ai-security/SKILL.md) | coding | claude-skills |
| [analytics-tracking](skills/analytics-tracking/SKILL.md) | data-analytics | claude-skills |
| [andreessen](skills/andreessen/SKILL.md) | other | claude-skills |
| [api-design-reviewer](skills/api-design-reviewer/SKILL.md) | coding | claude-skills |
| [api-test-suite-builder](skills/api-test-suite-builder/SKILL.md) | coding | claude-skills |
| [app-store-optimization](skills/app-store-optimization/SKILL.md) | productivity | claude-skills |
| [apple-hig-expert](skills/apple-hig-expert/SKILL.md) | design | claude-skills |
| [ar-resume](skills/ar-resume/SKILL.md) | automation | claude-skills |
| [ar-status](skills/ar-status/SKILL.md) | automation | claude-skills |
| [arquiteto-de-empresa](skills/arquiteto-de-empresa/SKILL.md) | documents | claude-skills |
| [atlassian-templates](skills/atlassian-templates/SKILL.md) | productivity | claude-skills |
| [aws-solution-architect](skills/aws-solution-architect/SKILL.md) | coding | claude-skills |
| [azure-cloud-architect](skills/azure-cloud-architect/SKILL.md) | coding | claude-skills |
| [behuman](skills/behuman/SKILL.md) | productivity | claude-skills |
| [board-deck-builder](skills/board-deck-builder/SKILL.md) | documents | claude-skills |
| [board-meeting](skills/board-meeting/SKILL.md) | other | claude-skills |
| [board-prep](skills/board-prep/SKILL.md) | other | claude-skills |
| [boardroom](skills/boardroom/SKILL.md) | other | claude-skills |
| [boost-asio-pro](skills/boost-asio-pro/SKILL.md) | coding | claude-skills |
| [brand-guidelines](skills/brand-guidelines/SKILL.md) | design | claude-skills |
| [browser-automation](skills/browser-automation/SKILL.md) | automation | claude-skills |
| [browserstack](skills/browserstack/SKILL.md) | coding | claude-skills |
| [business-growth-skills](skills/business-growth-skills/SKILL.md) | productivity | claude-skills |
| [business-investment-advisor](skills/business-investment-advisor/SKILL.md) | data-analytics | claude-skills |
| [business-name-fit](skills/business-name-fit/SKILL.md) | productivity | claude-skills |
| [c-level-agents](skills/c-level-agents/SKILL.md) | other | claude-skills |
| [c-level-skills](skills/c-level-skills/SKILL.md) | other | claude-skills |
| [campaign-analytics](skills/campaign-analytics/SKILL.md) | data-analytics | claude-skills |
| [capa-officer](skills/capa-officer/SKILL.md) | other | claude-skills |
| [capacity-planner](skills/capacity-planner/SKILL.md) | productivity | claude-skills |
| [capture](skills/capture/SKILL.md) | productivity | claude-skills |
| [cco-review](skills/cco-review/SKILL.md) | other | claude-skills |
| [cdo-review](skills/cdo-review/SKILL.md) | other | claude-skills |
| [ceo-advisor](skills/ceo-advisor/SKILL.md) | other | claude-skills |
| [cfo-advisor](skills/cfo-advisor/SKILL.md) | data-analytics | claude-skills |
| [challenge](skills/challenge/SKILL.md) | other | claude-skills |
| [change-management](skills/change-management/SKILL.md) | other | claude-skills |
| [channel-economics](skills/channel-economics/SKILL.md) | productivity | claude-skills |
| [chaos-engineering](skills/chaos-engineering/SKILL.md) | coding | claude-skills |
| [chief-ai-officer-advisor](skills/chief-ai-officer-advisor/SKILL.md) | other | claude-skills |
| [chief-customer-officer-advisor](skills/chief-customer-officer-advisor/SKILL.md) | productivity | claude-skills |
| [chief-data-officer-advisor](skills/chief-data-officer-advisor/SKILL.md) | data-analytics | claude-skills |
| [chief-of-staff](skills/chief-of-staff/SKILL.md) | other | claude-skills |
| [chro-advisor](skills/chro-advisor/SKILL.md) | other | claude-skills |
| [churn-prevention](skills/churn-prevention/SKILL.md) | productivity | claude-skills |
| [ci-cd-pipeline-builder](skills/ci-cd-pipeline-builder/SKILL.md) | coding | claude-skills |
| [cinematic-shot-prompting](skills/cinematic-shot-prompting/SKILL.md) | video | claude-skills |
| [ciso-advisor](skills/ciso-advisor/SKILL.md) | other | claude-skills |
| [claude-coach](skills/claude-coach/SKILL.md) | productivity | claude-skills |
| [clinical-research](skills/clinical-research/SKILL.md) | research | claude-skills |
| [cloud-finops](skills/cloud-finops/SKILL.md) | data-analytics | claude-skills |
| [cloud-security](skills/cloud-security/SKILL.md) | coding | claude-skills |
| [cmmc-readiness](skills/cmmc-readiness/SKILL.md) | other | claude-skills |
| [cmo-advisor](skills/cmo-advisor/SKILL.md) | productivity | claude-skills |
| [code-reviewer](skills/code-reviewer/SKILL.md) | coding | claude-skills |
| [code-to-prd](skills/code-to-prd/SKILL.md) | documents | claude-skills |
| [code-tour](skills/code-tour/SKILL.md) | coding | claude-skills |
| [codebase-onboarding](skills/codebase-onboarding/SKILL.md) | coding | claude-skills |
| [coding-agent-rollout](skills/coding-agent-rollout/SKILL.md) | coding | claude-skills |
| [cold-email](skills/cold-email/SKILL.md) | productivity | claude-skills |
| [collab-proof](skills/collab-proof/SKILL.md) | productivity | claude-skills |
| [commercial-forecaster](skills/commercial-forecaster/SKILL.md) | productivity | claude-skills |
| [commercial-policy](skills/commercial-policy/SKILL.md) | productivity | claude-skills |
| [commit-craft](skills/commit-craft/SKILL.md) | coding | claude-skills |
| [company-os](skills/company-os/SKILL.md) | other | claude-skills |
| [competitive-intel](skills/competitive-intel/SKILL.md) | research | claude-skills |
| [competitive-teardown](skills/competitive-teardown/SKILL.md) | research | claude-skills |
| [competitor-alternatives](skills/competitor-alternatives/SKILL.md) | productivity | claude-skills |
| [compliance-os](skills/compliance-os/SKILL.md) | other | claude-skills |
| [confluence-expert](skills/confluence-expert/SKILL.md) | productivity | claude-skills |
| [content-humanizer](skills/content-humanizer/SKILL.md) | productivity | claude-skills |
| [content-production](skills/content-production/SKILL.md) | productivity | claude-skills |
| [content-strategy](skills/content-strategy/SKILL.md) | productivity | claude-skills |
| [context-engine](skills/context-engine/SKILL.md) | other | claude-skills |
| [contract-and-proposal-writer](skills/contract-and-proposal-writer/SKILL.md) | documents | claude-skills |
| [coo-advisor](skills/coo-advisor/SKILL.md) | other | claude-skills |
| [copy-editing](skills/copy-editing/SKILL.md) | productivity | claude-skills |
| [coverage](skills/coverage/SKILL.md) | coding | claude-skills |
| [cpo-advisor](skills/cpo-advisor/SKILL.md) | other | claude-skills |
| [cra-readiness](skills/cra-readiness/SKILL.md) | other | claude-skills |
| [cro-advisor](skills/cro-advisor/SKILL.md) | productivity | claude-skills |
| [cross-eval](skills/cross-eval/SKILL.md) | other | claude-skills |
| [cto-advisor](skills/cto-advisor/SKILL.md) | coding | claude-skills |
| [cto-review](skills/cto-review/SKILL.md) | coding | claude-skills |
| [culture-architect](skills/culture-architect/SKILL.md) | other | claude-skills |
| [customer-success-manager](skills/customer-success-manager/SKILL.md) | productivity | claude-skills |
| [data-quality-auditor](skills/data-quality-auditor/SKILL.md) | data-analytics | claude-skills |
| [database-designer](skills/database-designer/SKILL.md) | coding | claude-skills |
| [database-schema-designer](skills/database-schema-designer/SKILL.md) | coding | claude-skills |
| [deal-desk](skills/deal-desk/SKILL.md) | productivity | claude-skills |
| [decide](skills/decide/SKILL.md) | other | claude-skills |
| [decision-logger](skills/decision-logger/SKILL.md) | productivity | claude-skills |
| [deep-learning-book](skills/deep-learning-book/SKILL.md) | research | claude-skills |
| [deep-work](skills/deep-work/SKILL.md) | productivity | claude-skills |
| [deepread](skills/deepread/SKILL.md) | research | claude-skills |
| [demo-video](skills/demo-video/SKILL.md) | video | claude-skills |
| [dependency-auditor](skills/dependency-auditor/SKILL.md) | coding | claude-skills |
| [design-qa](skills/design-qa/SKILL.md) | design | claude-skills |
| [design-system](skills/design-system/SKILL.md) | design | claude-skills |
| [dora-readiness](skills/dora-readiness/SKILL.md) | other | claude-skills |
| [dossier](skills/dossier/SKILL.md) | research | claude-skills |
| [email-template-builder](skills/email-template-builder/SKILL.md) | coding | claude-skills |
| [embedded-iot-mentor](skills/embedded-iot-mentor/SKILL.md) | coding | claude-skills |
| [engineering-advanced-skills](skills/engineering-advanced-skills/SKILL.md) | coding | claude-skills |
| [epic-design](skills/epic-design/SKILL.md) | design | claude-skills |
| [eu-ai-act-specialist](skills/eu-ai-act-specialist/SKILL.md) | other | claude-skills |
| [eval](skills/eval/SKILL.md) | automation | claude-skills |
| [executive-mentor](skills/executive-mentor/SKILL.md) | other | claude-skills |
| [experiment-designer](skills/experiment-designer/SKILL.md) | data-analytics | claude-skills |
| [extract](skills/extract/SKILL.md) | automation | claude-skills |
| [fable-goal](skills/fable-goal/SKILL.md) | productivity | claude-skills |
| [fda-consultant-specialist](skills/fda-consultant-specialist/SKILL.md) | other | claude-skills |
| [finance-skills](skills/finance-skills/SKILL.md) | data-analytics | claude-skills |
| [financial-analyst](skills/financial-analyst/SKILL.md) | data-analytics | claude-skills |
| [fix](skills/fix/SKILL.md) | coding | claude-skills |
| [focused-fix](skills/focused-fix/SKILL.md) | coding | claude-skills |
| [form-cro](skills/form-cro/SKILL.md) | productivity | claude-skills |
| [founder-coach](skills/founder-coach/SKILL.md) | other | claude-skills |
| [founder-mode](skills/founder-mode/SKILL.md) | other | claude-skills |
| [free-tool-strategy](skills/free-tool-strategy/SKILL.md) | productivity | claude-skills |
| [full-page-screenshot](skills/full-page-screenshot/SKILL.md) | automation | claude-skills |
| [game-universe-studio](skills/game-universe-studio/SKILL.md) | coding | claude-skills |
| [gc-review](skills/gc-review/SKILL.md) | other | claude-skills |
| [gcp-cloud-architect](skills/gcp-cloud-architect/SKILL.md) | coding | claude-skills |
| [gdpr-dsgvo-expert](skills/gdpr-dsgvo-expert/SKILL.md) | other | claude-skills |
| [general-counsel-advisor](skills/general-counsel-advisor/SKILL.md) | other | claude-skills |
| [generate](skills/generate/SKILL.md) | coding | claude-skills |
| [git-worktree-manager](skills/git-worktree-manager/SKILL.md) | coding | claude-skills |
| [google-workspace-cli](skills/google-workspace-cli/SKILL.md) | automation | claude-skills |
| [grants](skills/grants/SKILL.md) | research | claude-skills |
| [grill-me](skills/grill-me/SKILL.md) | productivity | claude-skills |
| [hard-call](skills/hard-call/SKILL.md) | other | claude-skills |
| [hivemind](skills/hivemind/SKILL.md) | automation | claude-skills |
| [hub-run](skills/hub-run/SKILL.md) | automation | claude-skills |
| [hub-status](skills/hub-status/SKILL.md) | automation | claude-skills |
| [human-gate](skills/human-gate/SKILL.md) | productivity | claude-skills |
| [i18n-localization](skills/i18n-localization/SKILL.md) | coding | claude-skills |
| [inbox-setup](skills/inbox-setup/SKILL.md) | productivity | claude-skills |
| [inbox-triage](skills/inbox-triage/SKILL.md) | productivity | claude-skills |
| [incident-commander](skills/incident-commander/SKILL.md) | coding | claude-skills |
| [incident-response](skills/incident-response/SKILL.md) | coding | claude-skills |
| [information-security-manager-iso27001](skills/information-security-manager-iso27001/SKILL.md) | other | claude-skills |
| [internal-comms](skills/internal-comms/SKILL.md) | productivity | claude-skills |
| [internal-narrative](skills/internal-narrative/SKILL.md) | other | claude-skills |
| [interview-mapper](skills/interview-mapper/SKILL.md) | research | claude-skills |
| [interview-system-designer](skills/interview-system-designer/SKILL.md) | productivity | claude-skills |
| [intl-expansion](skills/intl-expansion/SKILL.md) | other | claude-skills |
| [isms-audit-expert](skills/isms-audit-expert/SKILL.md) | other | claude-skills |
| [iso42001-specialist](skills/iso42001-specialist/SKILL.md) | other | claude-skills |
| [karpathy-coder](skills/karpathy-coder/SKILL.md) | coding | claude-skills |
| [knowledge-ops](skills/knowledge-ops/SKILL.md) | documents | claude-skills |
| [kubernetes-operator](skills/kubernetes-operator/SKILL.md) | coding | claude-skills |
| [landing](skills/landing/SKILL.md) | design | claude-skills |
| [landing-page-generator](skills/landing-page-generator/SKILL.md) | design | claude-skills |
| [launch-strategy](skills/launch-strategy/SKILL.md) | productivity | claude-skills |
| [linkedin-analytics](skills/linkedin-analytics/SKILL.md) | documents | claude-skills |
| [linkedin-content](skills/linkedin-content/SKILL.md) | documents | claude-skills |
| [linkedin-engagement](skills/linkedin-engagement/SKILL.md) | documents | claude-skills |
| [linkedin-profile](skills/linkedin-profile/SKILL.md) | documents | claude-skills |
| [linkedin-skills](skills/linkedin-skills/SKILL.md) | documents | claude-skills |
| [linkedin-strategy](skills/linkedin-strategy/SKILL.md) | documents | claude-skills |
| [litreview](skills/litreview/SKILL.md) | research | claude-skills |
| [llm-cost-optimizer](skills/llm-cost-optimizer/SKILL.md) | data-analytics | claude-skills |
| [llm-wiki](skills/llm-wiki/SKILL.md) | productivity | claude-skills |
| [local-seo-manager](skills/local-seo-manager/SKILL.md) | productivity | claude-skills |
| [loop-library](skills/loop-library/SKILL.md) | automation | claude-skills |
| [ma-playbook](skills/ma-playbook/SKILL.md) | other | claude-skills |
| [markdown-html-orchestrator](skills/markdown-html-orchestrator/SKILL.md) | documents | claude-skills |
| [market-research](skills/market-research/SKILL.md) | research | claude-skills |
| [marketing-context](skills/marketing-context/SKILL.md) | productivity | claude-skills |
| [marketing-demand-acquisition](skills/marketing-demand-acquisition/SKILL.md) | productivity | claude-skills |
| [marketing-ideas](skills/marketing-ideas/SKILL.md) | productivity | claude-skills |
| [marketing-ops](skills/marketing-ops/SKILL.md) | productivity | claude-skills |
| [marketing-psychology](skills/marketing-psychology/SKILL.md) | productivity | claude-skills |
| [marketing-skills](skills/marketing-skills/SKILL.md) | productivity | claude-skills |
| [marketing-strategy-pmm](skills/marketing-strategy-pmm/SKILL.md) | productivity | claude-skills |
| [mcp-oauth-triage](skills/mcp-oauth-triage/SKILL.md) | coding | claude-skills |
| [mcp-server-builder](skills/mcp-server-builder/SKILL.md) | coding | claude-skills |
| [md-document](skills/md-document/SKILL.md) | documents | claude-skills |
| [md-review](skills/md-review/SKILL.md) | documents | claude-skills |
| [md-slides](skills/md-slides/SKILL.md) | documents | claude-skills |
| [mdr-745-specialist](skills/mdr-745-specialist/SKILL.md) | other | claude-skills |
| [medical-device-software](skills/medical-device-software/SKILL.md) | other | claude-skills |
| [meeting-analyzer](skills/meeting-analyzer/SKILL.md) | productivity | claude-skills |
| [meetings](skills/meetings/SKILL.md) | productivity | claude-skills |
| [memory-engineering](skills/memory-engineering/SKILL.md) | coding | claude-skills |
| [memory-review](skills/memory-review/SKILL.md) | automation | claude-skills |
| [memory-status](skills/memory-status/SKILL.md) | automation | claude-skills |
| [migrate](skills/migrate/SKILL.md) | coding | claude-skills |
| [migration-architect](skills/migration-architect/SKILL.md) | coding | claude-skills |
| [minimalist](skills/minimalist/SKILL.md) | coding | claude-skills |
| [mobile-release](skills/mobile-release/SKILL.md) | coding | claude-skills |
| [monetize](skills/monetize/SKILL.md) | productivity | claude-skills |
| [monorepo-navigator](skills/monorepo-navigator/SKILL.md) | coding | claude-skills |
| [month-end-close](skills/month-end-close/SKILL.md) | data-analytics | claude-skills |
| [ms365-tenant-manager](skills/ms365-tenant-manager/SKILL.md) | automation | claude-skills |
| [named-persona-adversarial-review](skills/named-persona-adversarial-review/SKILL.md) | coding | claude-skills |
| [nis2-readiness](skills/nis2-readiness/SKILL.md) | other | claude-skills |
| [notebooklm](skills/notebooklm/SKILL.md) | productivity | claude-skills |
| [observability-designer](skills/observability-designer/SKILL.md) | coding | claude-skills |
| [office-hours](skills/office-hours/SKILL.md) | productivity | claude-skills |
| [onboarding-cro](skills/onboarding-cro/SKILL.md) | productivity | claude-skills |
| [org-health-diagnostic](skills/org-health-diagnostic/SKILL.md) | productivity | claude-skills |
| [page-cro](skills/page-cro/SKILL.md) | productivity | claude-skills |
| [paid-ads](skills/paid-ads/SKILL.md) | productivity | claude-skills |
| [partnerships-architect](skills/partnerships-architect/SKILL.md) | productivity | claude-skills |
| [passive-deal-screener](skills/passive-deal-screener/SKILL.md) | data-analytics | claude-skills |
| [patent](skills/patent/SKILL.md) | research | claude-skills |
| [paywall-upgrade-cro](skills/paywall-upgrade-cro/SKILL.md) | productivity | claude-skills |
| [performance-profiler](skills/performance-profiler/SKILL.md) | coding | claude-skills |
| [popup-cro](skills/popup-cro/SKILL.md) | productivity | claude-skills |
| [post-mortem](skills/post-mortem/SKILL.md) | productivity | claude-skills |
| [postmortem](skills/postmortem/SKILL.md) | productivity | claude-skills |
| [pr-review-expert](skills/pr-review-expert/SKILL.md) | coding | claude-skills |
| [pricing-strategist](skills/pricing-strategist/SKILL.md) | productivity | claude-skills |
| [pricing-strategy](skills/pricing-strategy/SKILL.md) | productivity | claude-skills |
| [process-mapper](skills/process-mapper/SKILL.md) | productivity | claude-skills |
| [procurement-optimizer](skills/procurement-optimizer/SKILL.md) | data-analytics | claude-skills |
| [product-analytics](skills/product-analytics/SKILL.md) | data-analytics | claude-skills |
| [product-discovery](skills/product-discovery/SKILL.md) | research | claude-skills |
| [product-manager-toolkit](skills/product-manager-toolkit/SKILL.md) | productivity | claude-skills |
| [product-research](skills/product-research/SKILL.md) | research | claude-skills |
| [product-skills](skills/product-skills/SKILL.md) | productivity | claude-skills |
| [product-strategist](skills/product-strategist/SKILL.md) | productivity | claude-skills |
| [programmatic-seo](skills/programmatic-seo/SKILL.md) | productivity | claude-skills |
| [promote](skills/promote/SKILL.md) | productivity | claude-skills |
| [prompt-engineer-toolkit](skills/prompt-engineer-toolkit/SKILL.md) | coding | claude-skills |
| [prompt-governance](skills/prompt-governance/SKILL.md) | coding | claude-skills |
| [pulse](skills/pulse/SKILL.md) | research | claude-skills |
| [pw](skills/pw/SKILL.md) | coding | claude-skills |
| [pw-init](skills/pw-init/SKILL.md) | coding | claude-skills |
| [pw-review](skills/pw-review/SKILL.md) | coding | claude-skills |
| [qms-audit-expert](skills/qms-audit-expert/SKILL.md) | other | claude-skills |
| [quality-documentation-manager](skills/quality-documentation-manager/SKILL.md) | other | claude-skills |
| [quality-manager-qmr](skills/quality-manager-qmr/SKILL.md) | other | claude-skills |
| [quality-manager-qms-iso13485](skills/quality-manager-qms-iso13485/SKILL.md) | other | claude-skills |
| [rag-architect](skills/rag-architect/SKILL.md) | coding | claude-skills |
| [readme-polish](skills/readme-polish/SKILL.md) | documents | claude-skills |
| [red-green-proof](skills/red-green-proof/SKILL.md) | coding | claude-skills |
| [red-team](skills/red-team/SKILL.md) | coding | claude-skills |
| [referral-program](skills/referral-program/SKILL.md) | productivity | claude-skills |
| [reflect](skills/reflect/SKILL.md) | productivity | claude-skills |
| [regulatory-affairs-head](skills/regulatory-affairs-head/SKILL.md) | other | claude-skills |
| [remember](skills/remember/SKILL.md) | productivity | claude-skills |
| [report](skills/report/SKILL.md) | coding | claude-skills |
| [research](skills/research/SKILL.md) | research | claude-skills |
| [research-finance](skills/research-finance/SKILL.md) | data-analytics | claude-skills |
| [research-ops-skills](skills/research-ops-skills/SKILL.md) | research | claude-skills |
| [revenue-operations](skills/revenue-operations/SKILL.md) | productivity | claude-skills |
| [rfp-responder](skills/rfp-responder/SKILL.md) | productivity | claude-skills |
| [risk-management-specialist](skills/risk-management-specialist/SKILL.md) | other | claude-skills |
| [roadmap-communicator](skills/roadmap-communicator/SKILL.md) | documents | claude-skills |
| [roast](skills/roast/SKILL.md) | productivity | claude-skills |
| [runbook-generator](skills/runbook-generator/SKILL.md) | coding | claude-skills |
| [saas-metrics-coach](skills/saas-metrics-coach/SKILL.md) | data-analytics | claude-skills |
| [saas-scaffolder](skills/saas-scaffolder/SKILL.md) | coding | claude-skills |
| [sales-engineer](skills/sales-engineer/SKILL.md) | productivity | claude-skills |
| [scenario-war-room](skills/scenario-war-room/SKILL.md) | productivity | claude-skills |
| [schema-markup](skills/schema-markup/SKILL.md) | coding | claude-skills |
| [scrum-master](skills/scrum-master/SKILL.md) | productivity | claude-skills |
| [secrets-vault-manager](skills/secrets-vault-manager/SKILL.md) | coding | claude-skills |
| [security-guidance](skills/security-guidance/SKILL.md) | coding | claude-skills |
| [security-pen-testing](skills/security-pen-testing/SKILL.md) | coding | claude-skills |
| [self-eval](skills/self-eval/SKILL.md) | productivity | claude-skills |
| [senior-architect](skills/senior-architect/SKILL.md) | coding | claude-skills |
| [senior-computer-vision](skills/senior-computer-vision/SKILL.md) | coding | claude-skills |
| [senior-data-engineer](skills/senior-data-engineer/SKILL.md) | coding | claude-skills |
| [senior-data-scientist](skills/senior-data-scientist/SKILL.md) | data-analytics | claude-skills |
| [senior-devops](skills/senior-devops/SKILL.md) | coding | claude-skills |
| [senior-ml-engineer](skills/senior-ml-engineer/SKILL.md) | coding | claude-skills |
| [senior-pm](skills/senior-pm/SKILL.md) | productivity | claude-skills |
| [senior-prompt-engineer](skills/senior-prompt-engineer/SKILL.md) | coding | claude-skills |
| [senior-qa](skills/senior-qa/SKILL.md) | coding | claude-skills |
| [senior-security](skills/senior-security/SKILL.md) | coding | claude-skills |
| [seo-audit](skills/seo-audit/SKILL.md) | productivity | claude-skills |
| [session-handoff](skills/session-handoff/SKILL.md) | productivity | claude-skills |
| [setup](skills/setup/SKILL.md) | coding | claude-skills |
| [ship-gate](skills/ship-gate/SKILL.md) | coding | claude-skills |
| [signup-flow-cro](skills/signup-flow-cro/SKILL.md) | productivity | claude-skills |
| [site-architecture](skills/site-architecture/SKILL.md) | productivity | claude-skills |
| [skill-retro](skills/skill-retro/SKILL.md) | productivity | claude-skills |
| [skill-security-auditor](skills/skill-security-auditor/SKILL.md) | coding | claude-skills |
| [slo-architect](skills/slo-architect/SKILL.md) | coding | claude-skills |
| [snowflake-development](skills/snowflake-development/SKILL.md) | coding | claude-skills |
| [soc2-compliance](skills/soc2-compliance/SKILL.md) | other | claude-skills |
| [social-content](skills/social-content/SKILL.md) | documents | claude-skills |
| [social-media-analyzer](skills/social-media-analyzer/SKILL.md) | documents | claude-skills |
| [social-media-manager](skills/social-media-manager/SKILL.md) | documents | claude-skills |
| [source-audit](skills/source-audit/SKILL.md) | research | claude-skills |
| [spec-driven-workflow](skills/spec-driven-workflow/SKILL.md) | coding | claude-skills |
| [spec-to-repo](skills/spec-to-repo/SKILL.md) | coding | claude-skills |
| [spinning-up-deep-rl](skills/spinning-up-deep-rl/SKILL.md) | coding | claude-skills |
| [sql-database-assistant](skills/sql-database-assistant/SKILL.md) | coding | claude-skills |
| [stage-launch](skills/stage-launch/SKILL.md) | coding | claude-skills |
| [statistical-analyst](skills/statistical-analyst/SKILL.md) | data-analytics | claude-skills |
| [stock-analysis](skills/stock-analysis/SKILL.md) | data-analytics | claude-skills |
| [strategic-alignment](skills/strategic-alignment/SKILL.md) | productivity | claude-skills |
| [stress-test](skills/stress-test/SKILL.md) | productivity | claude-skills |
| [strict-api](skills/strict-api/SKILL.md) | coding | claude-skills |
| [stripe-integration-expert](skills/stripe-integration-expert/SKILL.md) | coding | claude-skills |
| [support-ops](skills/support-ops/SKILL.md) | productivity | claude-skills |
| [swedish-mentor](skills/swedish-mentor/SKILL.md) | other | claude-skills |
| [syllabus](skills/syllabus/SKILL.md) | research | claude-skills |
| [tdd-guide](skills/tdd-guide/SKILL.md) | coding | claude-skills |
| [team-communications](skills/team-communications/SKILL.md) | documents | claude-skills |
| [tech-stack-evaluator](skills/tech-stack-evaluator/SKILL.md) | coding | claude-skills |
| [testrail](skills/testrail/SKILL.md) | coding | claude-skills |
| [threat-detection](skills/threat-detection/SKILL.md) | coding | claude-skills |
| [ui-design-system](skills/ui-design-system/SKILL.md) | design | claude-skills |
| [universal-scraping-architect](skills/universal-scraping-architect/SKILL.md) | coding | claude-skills |
| [ux-researcher-designer](skills/ux-researcher-designer/SKILL.md) | design | claude-skills |
| [vendor-management](skills/vendor-management/SKILL.md) | productivity | claude-skills |
| [video-content-strategist](skills/video-content-strategist/SKILL.md) | video | claude-skills |
| [vpe-advisor](skills/vpe-advisor/SKILL.md) | productivity | claude-skills |
| [webinar-marketing](skills/webinar-marketing/SKILL.md) | productivity | claude-skills |
| [weekly-review](skills/weekly-review/SKILL.md) | productivity | claude-skills |
| [x-twitter-growth](skills/x-twitter-growth/SKILL.md) | documents | claude-skills |
| [youtube-full](skills/youtube-full/SKILL.md) | video | claude-skills |
| [article-to-social-posts](skills/article-to-social-posts/SKILL.md) | productivity | thinkwithblack |
| [black-meta-ad-setting](skills/black-meta-ad-setting/SKILL.md) | productivity | thinkwithblack |
| [forecast-event-profit](skills/forecast-event-profit/SKILL.md) | productivity | thinkwithblack |
| [inf-05-07](skills/inf-05-07/SKILL.md) | data-analytics | thinkwithblack |
| [mk-001](skills/mk-001/SKILL.md) | productivity | thinkwithblack |
| [mk-003](skills/mk-003/SKILL.md) | productivity | thinkwithblack |
| [mk-004](skills/mk-004/SKILL.md) | productivity | thinkwithblack |
| [mk-005](skills/mk-005/SKILL.md) | productivity | thinkwithblack |
| [mk-006](skills/mk-006/SKILL.md) | productivity | thinkwithblack |
| [mk-012](skills/mk-012/SKILL.md) | productivity | thinkwithblack |
| [mk-014](skills/mk-014/SKILL.md) | productivity | thinkwithblack |
| [mk-016](skills/mk-016/SKILL.md) | productivity | thinkwithblack |
| [mk-017](skills/mk-017/SKILL.md) | productivity | thinkwithblack |
| [mk-021](skills/mk-021/SKILL.md) | productivity | thinkwithblack |
| [mk-024](skills/mk-024/SKILL.md) | productivity | thinkwithblack |
| [mk-027](skills/mk-027/SKILL.md) | productivity | thinkwithblack |
| [mk-028](skills/mk-028/SKILL.md) | productivity | thinkwithblack |
| [mk-032](skills/mk-032/SKILL.md) | productivity | thinkwithblack |
| [mk-038](skills/mk-038/SKILL.md) | productivity | thinkwithblack |
| [mk-040](skills/mk-040/SKILL.md) | productivity | thinkwithblack |
| [mk-041](skills/mk-041/SKILL.md) | productivity | thinkwithblack |
| [mk-042](skills/mk-042/SKILL.md) | productivity | thinkwithblack |
| [mk-043](skills/mk-043/SKILL.md) | productivity | thinkwithblack |
| [mk-046](skills/mk-046/SKILL.md) | productivity | thinkwithblack |
| [mk-047](skills/mk-047/SKILL.md) | productivity | thinkwithblack |
| [mk-051](skills/mk-051/SKILL.md) | productivity | thinkwithblack |
| [mk-052](skills/mk-052/SKILL.md) | productivity | thinkwithblack |
| [mk-053](skills/mk-053/SKILL.md) | productivity | thinkwithblack |
| [mk-054](skills/mk-054/SKILL.md) | productivity | thinkwithblack |
| [mk-055](skills/mk-055/SKILL.md) | productivity | thinkwithblack |
| [mk-056](skills/mk-056/SKILL.md) | productivity | thinkwithblack |
| [mk-057](skills/mk-057/SKILL.md) | productivity | thinkwithblack |
| [mk-058](skills/mk-058/SKILL.md) | productivity | thinkwithblack |
| [mk-059](skills/mk-059/SKILL.md) | productivity | thinkwithblack |
| [mk-060](skills/mk-060/SKILL.md) | productivity | thinkwithblack |
| [mk-061](skills/mk-061/SKILL.md) | productivity | thinkwithblack |
| [mk-062](skills/mk-062/SKILL.md) | productivity | thinkwithblack |
| [mk-063](skills/mk-063/SKILL.md) | productivity | thinkwithblack |
| [mk-064](skills/mk-064/SKILL.md) | productivity | thinkwithblack |
| [mk-065](skills/mk-065/SKILL.md) | productivity | thinkwithblack |
| [mk-066](skills/mk-066/SKILL.md) | productivity | thinkwithblack |
| [mk-067](skills/mk-067/SKILL.md) | productivity | thinkwithblack |
| [mk-068](skills/mk-068/SKILL.md) | productivity | thinkwithblack |
| [mk-069](skills/mk-069/SKILL.md) | productivity | thinkwithblack |
| [mk-070](skills/mk-070/SKILL.md) | productivity | thinkwithblack |
| [mk-071](skills/mk-071/SKILL.md) | productivity | thinkwithblack |
| [mk-072](skills/mk-072/SKILL.md) | productivity | thinkwithblack |
| [mk-074](skills/mk-074/SKILL.md) | productivity | thinkwithblack |
| [mk-075](skills/mk-075/SKILL.md) | productivity | thinkwithblack |
| [mk-078](skills/mk-078/SKILL.md) | productivity | thinkwithblack |
| [mk-079](skills/mk-079/SKILL.md) | productivity | thinkwithblack |
| [mk-081](skills/mk-081/SKILL.md) | productivity | thinkwithblack |
| [mk-082](skills/mk-082/SKILL.md) | productivity | thinkwithblack |
| [mk-083](skills/mk-083/SKILL.md) | productivity | thinkwithblack |
| [mk-085](skills/mk-085/SKILL.md) | productivity | thinkwithblack |
| [mk-086](skills/mk-086/SKILL.md) | productivity | thinkwithblack |
| [mk-087](skills/mk-087/SKILL.md) | productivity | thinkwithblack |
| [mk-088](skills/mk-088/SKILL.md) | productivity | thinkwithblack |
| [mk-089](skills/mk-089/SKILL.md) | productivity | thinkwithblack |
| [mk-090](skills/mk-090/SKILL.md) | productivity | thinkwithblack |
| [mk-092](skills/mk-092/SKILL.md) | productivity | thinkwithblack |
| [mk-093](skills/mk-093/SKILL.md) | productivity | thinkwithblack |
| [mk-094](skills/mk-094/SKILL.md) | productivity | thinkwithblack |
| [mk-095](skills/mk-095/SKILL.md) | productivity | thinkwithblack |
| [mk-096](skills/mk-096/SKILL.md) | productivity | thinkwithblack |
| [mk-097](skills/mk-097/SKILL.md) | productivity | thinkwithblack |
| [mk-098](skills/mk-098/SKILL.md) | productivity | thinkwithblack |
| [mk-099](skills/mk-099/SKILL.md) | productivity | thinkwithblack |
| [mk-100](skills/mk-100/SKILL.md) | productivity | thinkwithblack |
| [mk-101](skills/mk-101/SKILL.md) | productivity | thinkwithblack |
| [mk-102](skills/mk-102/SKILL.md) | productivity | thinkwithblack |
| [mk-103](skills/mk-103/SKILL.md) | productivity | thinkwithblack |
| [mk-104](skills/mk-104/SKILL.md) | productivity | thinkwithblack |
| [mk-105](skills/mk-105/SKILL.md) | productivity | thinkwithblack |
| [mk-106](skills/mk-106/SKILL.md) | productivity | thinkwithblack |
| [mk-107](skills/mk-107/SKILL.md) | productivity | thinkwithblack |
| [mk-108](skills/mk-108/SKILL.md) | productivity | thinkwithblack |
| [mk-109](skills/mk-109/SKILL.md) | productivity | thinkwithblack |
| [mk-110](skills/mk-110/SKILL.md) | productivity | thinkwithblack |
| [mk-111](skills/mk-111/SKILL.md) | productivity | thinkwithblack |
| [mk-112](skills/mk-112/SKILL.md) | productivity | thinkwithblack |
| [mk-113](skills/mk-113/SKILL.md) | productivity | thinkwithblack |
| [mk-114](skills/mk-114/SKILL.md) | productivity | thinkwithblack |
| [mk-115](skills/mk-115/SKILL.md) | productivity | thinkwithblack |
| [mk-116](skills/mk-116/SKILL.md) | productivity | thinkwithblack |
| [mk-117](skills/mk-117/SKILL.md) | productivity | thinkwithblack |
| [mk-118](skills/mk-118/SKILL.md) | productivity | thinkwithblack |
| [mk-119](skills/mk-119/SKILL.md) | productivity | thinkwithblack |
| [mk-120](skills/mk-120/SKILL.md) | productivity | thinkwithblack |
| [mk-121](skills/mk-121/SKILL.md) | productivity | thinkwithblack |
| [mk-122](skills/mk-122/SKILL.md) | productivity | thinkwithblack |
| [mk-126](skills/mk-126/SKILL.md) | productivity | thinkwithblack |
| [mk-127](skills/mk-127/SKILL.md) | productivity | thinkwithblack |
| [mk-129](skills/mk-129/SKILL.md) | productivity | thinkwithblack |
| [mk-130](skills/mk-130/SKILL.md) | productivity | thinkwithblack |
| [mk-131](skills/mk-131/SKILL.md) | productivity | thinkwithblack |
| [mk-132](skills/mk-132/SKILL.md) | productivity | thinkwithblack |
| [mk-133](skills/mk-133/SKILL.md) | productivity | thinkwithblack |
| [mk-134](skills/mk-134/SKILL.md) | productivity | thinkwithblack |
| [mk-135](skills/mk-135/SKILL.md) | productivity | thinkwithblack |
| [mk-136](skills/mk-136/SKILL.md) | productivity | thinkwithblack |
| [mk-137](skills/mk-137/SKILL.md) | productivity | thinkwithblack |
| [mk-139](skills/mk-139/SKILL.md) | productivity | thinkwithblack |
| [mk-142](skills/mk-142/SKILL.md) | productivity | thinkwithblack |
| [mk-143](skills/mk-143/SKILL.md) | productivity | thinkwithblack |
| [mk-146](skills/mk-146/SKILL.md) | productivity | thinkwithblack |
| [mk-147](skills/mk-147/SKILL.md) | productivity | thinkwithblack |
| [mk-148](skills/mk-148/SKILL.md) | productivity | thinkwithblack |
| [mk-149](skills/mk-149/SKILL.md) | productivity | thinkwithblack |
| [mk-150](skills/mk-150/SKILL.md) | productivity | thinkwithblack |
| [mk-151](skills/mk-151/SKILL.md) | productivity | thinkwithblack |
| [mk-152](skills/mk-152/SKILL.md) | productivity | thinkwithblack |
| [mk-153](skills/mk-153/SKILL.md) | productivity | thinkwithblack |
| [mk-154](skills/mk-154/SKILL.md) | productivity | thinkwithblack |
| [mk-155](skills/mk-155/SKILL.md) | productivity | thinkwithblack |
| [mk-156](skills/mk-156/SKILL.md) | productivity | thinkwithblack |
| [mk-157](skills/mk-157/SKILL.md) | productivity | thinkwithblack |
| [mk-158](skills/mk-158/SKILL.md) | productivity | thinkwithblack |
| [mk-159](skills/mk-159/SKILL.md) | productivity | thinkwithblack |
| [mk-160](skills/mk-160/SKILL.md) | productivity | thinkwithblack |
| [mk-161](skills/mk-161/SKILL.md) | productivity | thinkwithblack |
| [mk-162](skills/mk-162/SKILL.md) | productivity | thinkwithblack |
| [mk-163](skills/mk-163/SKILL.md) | productivity | thinkwithblack |
| [mk-164](skills/mk-164/SKILL.md) | productivity | thinkwithblack |
| [mk-165](skills/mk-165/SKILL.md) | productivity | thinkwithblack |
| [mk-166](skills/mk-166/SKILL.md) | productivity | thinkwithblack |
| [mk-167](skills/mk-167/SKILL.md) | productivity | thinkwithblack |
| [mk-172](skills/mk-172/SKILL.md) | productivity | thinkwithblack |
| [mk-173](skills/mk-173/SKILL.md) | productivity | thinkwithblack |
| [mk-174](skills/mk-174/SKILL.md) | productivity | thinkwithblack |
| [mk-181](skills/mk-181/SKILL.md) | productivity | thinkwithblack |
| [mk-182](skills/mk-182/SKILL.md) | productivity | thinkwithblack |
| [mk-183](skills/mk-183/SKILL.md) | productivity | thinkwithblack |
| [mk-186](skills/mk-186/SKILL.md) | productivity | thinkwithblack |
| [mk-187](skills/mk-187/SKILL.md) | productivity | thinkwithblack |
| [mk-204](skills/mk-204/SKILL.md) | productivity | thinkwithblack |
| [mk-205](skills/mk-205/SKILL.md) | productivity | thinkwithblack |
| [mk-206](skills/mk-206/SKILL.md) | productivity | thinkwithblack |
| [mk-207](skills/mk-207/SKILL.md) | productivity | thinkwithblack |
| [mk-208](skills/mk-208/SKILL.md) | productivity | thinkwithblack |
| [mk-209](skills/mk-209/SKILL.md) | productivity | thinkwithblack |
| [mk-211](skills/mk-211/SKILL.md) | productivity | thinkwithblack |
| [mk-232](skills/mk-232/SKILL.md) | productivity | thinkwithblack |
| [mk-234](skills/mk-234/SKILL.md) | productivity | thinkwithblack |
| [mk-238](skills/mk-238/SKILL.md) | productivity | thinkwithblack |
| [mk-240](skills/mk-240/SKILL.md) | productivity | thinkwithblack |
| [mk-241](skills/mk-241/SKILL.md) | productivity | thinkwithblack |
| [mk-242](skills/mk-242/SKILL.md) | productivity | thinkwithblack |
| [mk-243](skills/mk-243/SKILL.md) | productivity | thinkwithblack |
| [mk-252](skills/mk-252/SKILL.md) | productivity | thinkwithblack |
| [mk-253](skills/mk-253/SKILL.md) | productivity | thinkwithblack |
| [mk-254](skills/mk-254/SKILL.md) | productivity | thinkwithblack |
| [mk-255](skills/mk-255/SKILL.md) | productivity | thinkwithblack |
| [mk-256](skills/mk-256/SKILL.md) | productivity | thinkwithblack |
| [mk-261](skills/mk-261/SKILL.md) | productivity | thinkwithblack |
| [mk-262](skills/mk-262/SKILL.md) | productivity | thinkwithblack |
| [mk-263](skills/mk-263/SKILL.md) | productivity | thinkwithblack |
| [mk-264](skills/mk-264/SKILL.md) | productivity | thinkwithblack |
| [mk-265](skills/mk-265/SKILL.md) | productivity | thinkwithblack |
| [mk-267](skills/mk-267/SKILL.md) | productivity | thinkwithblack |
| [mk-268](skills/mk-268/SKILL.md) | productivity | thinkwithblack |
| [mk-269](skills/mk-269/SKILL.md) | productivity | thinkwithblack |
| [mk-270](skills/mk-270/SKILL.md) | productivity | thinkwithblack |
| [mk-271](skills/mk-271/SKILL.md) | productivity | thinkwithblack |
| [mk-272](skills/mk-272/SKILL.md) | productivity | thinkwithblack |
| [mk-273](skills/mk-273/SKILL.md) | productivity | thinkwithblack |
| [mk-274](skills/mk-274/SKILL.md) | productivity | thinkwithblack |
| [mk-275](skills/mk-275/SKILL.md) | productivity | thinkwithblack |
| [mk-276](skills/mk-276/SKILL.md) | productivity | thinkwithblack |
| [mk-277](skills/mk-277/SKILL.md) | productivity | thinkwithblack |
| [mk-279](skills/mk-279/SKILL.md) | video | thinkwithblack |
| [mk-287](skills/mk-287/SKILL.md) | video | thinkwithblack |
| [mk-288](skills/mk-288/SKILL.md) | video | thinkwithblack |
| [mk-289](skills/mk-289/SKILL.md) | video | thinkwithblack |
| [mk-290](skills/mk-290/SKILL.md) | video | thinkwithblack |
| [mk-291](skills/mk-291/SKILL.md) | video | thinkwithblack |
| [mk-292](skills/mk-292/SKILL.md) | video | thinkwithblack |
| [mk-308](skills/mk-308/SKILL.md) | productivity | thinkwithblack |
| [mk-309](skills/mk-309/SKILL.md) | productivity | thinkwithblack |
| [mk-312](skills/mk-312/SKILL.md) | productivity | thinkwithblack |
| [mk-313](skills/mk-313/SKILL.md) | productivity | thinkwithblack |
| [mk-314](skills/mk-314/SKILL.md) | productivity | thinkwithblack |
| [mk-315](skills/mk-315/SKILL.md) | productivity | thinkwithblack |
| [mk-317](skills/mk-317/SKILL.md) | productivity | thinkwithblack |
| [mk-339](skills/mk-339/SKILL.md) | productivity | thinkwithblack |
| [mk-352](skills/mk-352/SKILL.md) | productivity | thinkwithblack |
| [mk-354](skills/mk-354/SKILL.md) | productivity | thinkwithblack |
| [mk-355](skills/mk-355/SKILL.md) | productivity | thinkwithblack |
| [mk-358](skills/mk-358/SKILL.md) | productivity | thinkwithblack |
| [mk-359](skills/mk-359/SKILL.md) | productivity | thinkwithblack |
| [mk-360](skills/mk-360/SKILL.md) | productivity | thinkwithblack |
| [mk-361](skills/mk-361/SKILL.md) | productivity | thinkwithblack |
| [mk-362](skills/mk-362/SKILL.md) | productivity | thinkwithblack |
| [mk-363](skills/mk-363/SKILL.md) | productivity | thinkwithblack |
| [mk-364](skills/mk-364/SKILL.md) | productivity | thinkwithblack |
| [mk-365](skills/mk-365/SKILL.md) | productivity | thinkwithblack |
| [mk-372](skills/mk-372/SKILL.md) | data-analytics | thinkwithblack |
| [mk-373](skills/mk-373/SKILL.md) | data-analytics | thinkwithblack |
| [mk-374](skills/mk-374/SKILL.md) | data-analytics | thinkwithblack |
| [mk-376](skills/mk-376/SKILL.md) | data-analytics | thinkwithblack |
| [mk-377](skills/mk-377/SKILL.md) | data-analytics | thinkwithblack |
| [mk-378](skills/mk-378/SKILL.md) | data-analytics | thinkwithblack |
| [mk-379](skills/mk-379/SKILL.md) | data-analytics | thinkwithblack |
| [mk-380](skills/mk-380/SKILL.md) | data-analytics | thinkwithblack |
| [mk-383](skills/mk-383/SKILL.md) | data-analytics | thinkwithblack |
| [mk-384](skills/mk-384/SKILL.md) | data-analytics | thinkwithblack |
| [mk-385](skills/mk-385/SKILL.md) | data-analytics | thinkwithblack |
| [mk-386](skills/mk-386/SKILL.md) | data-analytics | thinkwithblack |
| [mk-387](skills/mk-387/SKILL.md) | data-analytics | thinkwithblack |
| [mk-389](skills/mk-389/SKILL.md) | productivity | thinkwithblack |
| [mk-390](skills/mk-390/SKILL.md) | productivity | thinkwithblack |
| [mk-391](skills/mk-391/SKILL.md) | productivity | thinkwithblack |
| [mk-393](skills/mk-393/SKILL.md) | productivity | thinkwithblack |
| [mk-394](skills/mk-394/SKILL.md) | productivity | thinkwithblack |
| [mk-395](skills/mk-395/SKILL.md) | productivity | thinkwithblack |
| [mk-396](skills/mk-396/SKILL.md) | productivity | thinkwithblack |
| [mk-397](skills/mk-397/SKILL.md) | productivity | thinkwithblack |
| [mk-398](skills/mk-398/SKILL.md) | data-analytics | thinkwithblack |
| [mk-400](skills/mk-400/SKILL.md) | productivity | thinkwithblack |
| [mk-404](skills/mk-404/SKILL.md) | productivity | thinkwithblack |
| [mk-405](skills/mk-405/SKILL.md) | productivity | thinkwithblack |
| [mk-406](skills/mk-406/SKILL.md) | productivity | thinkwithblack |
| [mk-409](skills/mk-409/SKILL.md) | data-analytics | thinkwithblack |
| [mk-410](skills/mk-410/SKILL.md) | data-analytics | thinkwithblack |
| [mk-415](skills/mk-415/SKILL.md) | productivity | thinkwithblack |
| [mk-416](skills/mk-416/SKILL.md) | productivity | thinkwithblack |
| [mk-420](skills/mk-420/SKILL.md) | documents | thinkwithblack |
| [mk-423](skills/mk-423/SKILL.md) | documents | thinkwithblack |
| [mk-425](skills/mk-425/SKILL.md) | documents | thinkwithblack |
| [mk-426](skills/mk-426/SKILL.md) | documents | thinkwithblack |
| [mk-427](skills/mk-427/SKILL.md) | data-analytics | thinkwithblack |
| [mk-428](skills/mk-428/SKILL.md) | data-analytics | thinkwithblack |
| [mk-429](skills/mk-429/SKILL.md) | data-analytics | thinkwithblack |
| [mk-432](skills/mk-432/SKILL.md) | data-analytics | thinkwithblack |
| [mk-433](skills/mk-433/SKILL.md) | data-analytics | thinkwithblack |
| [mk-434](skills/mk-434/SKILL.md) | data-analytics | thinkwithblack |
| [mk-435](skills/mk-435/SKILL.md) | data-analytics | thinkwithblack |
| [mk-436](skills/mk-436/SKILL.md) | data-analytics | thinkwithblack |
| [mk-441](skills/mk-441/SKILL.md) | data-analytics | thinkwithblack |
| [mk-444](skills/mk-444/SKILL.md) | productivity | thinkwithblack |
| [mk-448](skills/mk-448/SKILL.md) | productivity | thinkwithblack |
| [mk-450](skills/mk-450/SKILL.md) | productivity | thinkwithblack |
| [resize-ad-creatives](skills/resize-ad-creatives/SKILL.md) | productivity | thinkwithblack |
| [simplify-member-rules](skills/simplify-member-rules/SKILL.md) | productivity | thinkwithblack |
| [speak-human-en](skills/speak-human-en/SKILL.md) | productivity | thinkwithblack |
| [speak-human-tw](skills/speak-human-tw/SKILL.md) | productivity | thinkwithblack |
| [understand-problem-to-action](skills/understand-problem-to-action/SKILL.md) | productivity | thinkwithblack |
| [write-marketing-rollout-plan](skills/write-marketing-rollout-plan/SKILL.md) | productivity | thinkwithblack |
| [contract-writer](skills/contract-writer/SKILL.md) | productivity | closer-skill |
| [follow-up](skills/follow-up/SKILL.md) | productivity | closer-skill |
| [forecaster](skills/forecaster/SKILL.md) | productivity | closer-skill |
| [pipeline](skills/pipeline/SKILL.md) | productivity | closer-skill |
| [proposal-writer](skills/proposal-writer/SKILL.md) | productivity | closer-skill |
| [prospector](skills/prospector/SKILL.md) | productivity | closer-skill |
| [record-keeper](skills/record-keeper/SKILL.md) | productivity | closer-skill |
| [researcher](skills/researcher/SKILL.md) | productivity | closer-skill |
| [sales-coach](skills/sales-coach/SKILL.md) | productivity | closer-skill |
| [scheduler](skills/scheduler/SKILL.md) | productivity | closer-skill |
| [win-back](skills/win-back/SKILL.md) | productivity | closer-skill |
| [google-ads-launch-framework](skills/google-ads-launch-framework/SKILL.md) | productivity | marketing-agent-skills |
★ Featured on first publication. Existing Featured settings are preserved on reruns.

## Attribution

The 36 original BINDER team Skills use the repository PolyForm Noncommercial 1.0.0 license. The five existing adapted Skills retain their pinned OpenAI or Anthropic source attribution and Apache-2.0 license. The adapted Skills from the newer providers keep their pinned upstream attribution: MIT for rust-anything, reverse-engineer-anything, claude-remotion-skill, social-media-skills, storyskills, storytelling-skills, nonprofit-team-skills, marketing-agent-skills, claude-skills, thinkwithblack, closer-skill and the 52 pstack skills, Apache-2.0 for a2ui, video-shotcraft and the 8 egm skills. Each generated bundle contains the applicable LICENSE.txt and NOTICE.txt; the build also produces UPSTREAM_NOTICES.md.

Version v8 adds 783 Skills: 400 from alirezarezvani/claude-skills, 371 from backtrue/thinkwithblack-skill, 11 from Jakeschincariol/closer-skill, and the google-ads-launch-framework case study from marynacleo/marketing-agent-skills. The three v7 Skills geo-ai-search, video-animatic and video-conform carry the inlined scripts the v7 rules excluded. No new category exists yet, so the marketing, sales and social-media Skills sit in the nine existing groups: marketing and sales map to productivity, social-media maps to documents. The upstream claude-skills agent-designer is not in v8: its slug collides with the original BINDER team agent-designer, a different Skill the Dr. Eggbot agent uses; the collision needs a developer decision (rename or drop). The new providers are pinned by commit in catalog.json, their MIT texts are in licenses/, and scripts/bundle-skill-catalog.ts rebuilds the shipped bundle in resources/skill-catalog from the build output.

`bundles/egm/` held a copy of the `skills/` and `agents/` of the Elephant & Goldfish Model plugin by Google from the pinned `google/elephant-goldfish-model` commit, under the Apache License 2.0, except the `agents/openai.yaml` harness config in each skill folder, which is not included. In v6 it was a pack in `catalog.json`: the build published it as the one Skill `egm`. In v7 the pack is gone: the 8 skills are individual entries in `skills/egm-<name>/`, each with its own LICENSE.txt (Apache-2.0) and NOTICE.txt. The staged text keeps the v6 pack treatment: links, `/<name>` commands and `<name>` mentions of other egm skills read `egm-<name>`, `disable-model-invocation` is removed so `$egm-<name>` works with every provider, a skill that names a subagent carries `agents/` inlined, and links to files that no skill installs go to the pinned commit. To update them, copy the new upstream `skills/` and `agents/`, update the pinned commit in `catalog.json`, and increase `catalogVersion`.

`bundles/pstack/` held an unchanged copy of the `skills/` and `agents/` of the pstack plugin by Lauren Tan from the pinned `cursor/plugins` commit, under the MIT License. In v6 it was a pack in `catalog.json`: the build published it as the one Skill `pstack`. In v7 the pack is gone: the 52 skills are individual entries in `skills/pstack-<name>/`, each with its own LICENSE.txt (MIT) and NOTICE.txt. The staged text keeps the v6 pack treatment: links, `/<name>` commands and `<name>` mentions of other pstack skills read `pstack-<name>`, `disable-model-invocation` is removed so `$pstack-<name>` works with every provider, a skill that names a subagent carries `agents/` inlined, and links to files that no skill installs go to the pinned commit. To update them, copy the new upstream `skills/` and `agents/`, update the pinned commit in `catalog.json`, and increase `catalogVersion`.
