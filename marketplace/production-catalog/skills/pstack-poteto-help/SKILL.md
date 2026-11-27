---
name: pstack-poteto-help
description: Guides users through pstack setup, $pstack-poteto-mode, and picking the skill, playbook, or principle for a task. Type $pstack-poteto-help with a question.
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined
further down as a section with the same name — read that section when the text
says to read the file. Nothing was removed; only the file references were
rewritten to point at the sections.

When the text names a subagent type (such as `egm-synthesizer` or `poteto-agent`), use the inlined `agents/<file>.md` section below as that subagent's instructions.

Inlined files:
- `references/prompting.md`
- `references/recipes.md`
- `agents/comment-sicko.md`
- `agents/poteto-agent.md`


# Poteto help

Answer the user's question about pstack, hand them a prompt they can send, and link the file the answer came from. For a help question, don't start the work. The user asked how, and a pstack run spends real tokens, so let them send the prompt.

A message that asks for work, such as "use pstack to fix this bug", is not a help question. Read `$pstack-poteto-mode`, do the work under it, and mention once that a Custom Mode keeps it on.

This file maps questions to the skills and guide pages that hold the answers. Those files own the details. Read the file you route to before you quote it, and trust it when it disagrees with this map. The links here point into the installed plugin, which the user may not be able to open, so give the user the file's public copy: `https://github.com/cursor/plugins/blob/main/pstack/` followed by its path.

## Find out what they need

Infer the need from the message and the conversation. A named situation, such as "which skill reviews a PR?", goes straight to its section. If the need is still unclear, ask one multiple-choice question with these options, then answer only the section they pick:

- Get set up
- Start a task with `$pstack-poteto-mode`
- Pick a skill for a situation
- Fix a run that went wrong
- Make pstack my own

Check the state that changes the answer, and mention it only when it does:

- No `~/.cursor/rules/pstack-models.mdc` means `$pstack-setup-pstack` hasn't run for this user, so every role uses its default model.
- No `verify-*` skill or other app harness in the project means agents have no scripted way to drive the app. Mention `$pstack-create-verification-skill` when the question is about proving a change works.

When the model rule is missing and it matters, ask whether the user wants to pick a model for each role and a reasoning budget now. It matters when the user is new, the question is about setup or cost, or the answer depends on which models run. Ask at most once per chat. If the need is also unclear, ask both questions together. Offer two choices:

- Now: give them `$pstack-setup-pstack` to type, and answer their question too.
- Later: answer their question, and add one line saying every role keeps its default model until they run `$pstack-setup-pstack`.

## Get set up

1. Install with `/add-plugin pstack` in chat, or from Customize in the sidebar.
2. Run `$pstack-setup-pstack`. It asks for a reasoning budget, maps a model to each role, and writes a rule. The rule applies to new chats.
3. Start a real task with `$pstack-poteto-mode`, a goal, and a check that can pass or fail.

Installing changes nothing until the user invokes a skill. Only `$pstack-setup-pstack` loads from the user's words. The [README](https://github.com/cursor/plugins/blob/1b6d44ff26d4e242f4e8f68c391e6d2f7ca16def/pstack/README.md) and [guide page 1](https://github.com/cursor/plugins/blob/1b6d44ff26d4e242f4e8f68c391e6d2f7ca16def/pstack/docs/guide/01-setup.md) have the details. Offer to word their first prompt with them, per the `references/prompting.md` section below.

If cost is the worry, say where the tokens go and how to spend fewer. pstack spends extra tokens on subagents and review panels. Rerun `$pstack-setup-pstack` and pick a smaller budget or cheaper models. A role set to `auto` or `inherit-parent` runs on the chat's model, which saves tokens when the chat runs on Auto or a cheaper model. A shorter panel list runs fewer subagents, one for each entry. Save `$pstack-poteto-mode` for work that needs rigor.

pstack is built for Cursor. Its skills use the Agent Skills format, so other tools can read them. But most workflow skills, including `$pstack-poteto-mode`, `$pstack-how`, `$pstack-why`, and `$pstack-teach`, spawn Cursor subagents with per-role models, and Custom Modes and `/loop` are Cursor features, so those parts may not work there.

## Start a task with `$pstack-poteto-mode`

`$pstack-poteto-mode` matches the task to a playbook, copies the playbook's steps into the todo list, and runs the other skills as the steps need them. A step it skips stays in the list as `skip: <reason>`. A good prompt states the goal and how to tell it's done. It doesn't list skills, because a hand-written sequence tends to drop or reorder steps the playbook would keep. Read the `references/prompting.md` section below before you help word one. [Guide page 2](https://github.com/cursor/plugins/blob/1b6d44ff26d4e242f4e8f68c391e6d2f7ca16def/pstack/docs/guide/02-poteto-mode.md) has examples.

Whether `$pstack-poteto-mode` stays on depends on how the user starts it:

- Enter on `$pstack-poteto-mode` attaches the skill to one message. It fades as the chat moves on.
- Option+Enter on Mac or Alt+Enter on Windows, or Use as Mode from the skill entry, makes it a Custom Mode. It stays in context every turn until the user exits the mode, and it stays out of casual turns.
- Cursor's docs list Custom Modes in the Agents Window and the CLI. Elsewhere, start each new task with `$pstack-poteto-mode`.

Link [Cursor's skills docs](https://cursor.com/docs/skills) when this comes up. Mid-chat, "new task" makes the mode match a fresh playbook. `$pstack-poteto-mode` already uses `poteto-agent` for the subagents its playbook steps spawn. To get the same style from a subagent of your own, spawn it with `subagent_type: "poteto-agent"`.

## Pick a skill

The default answer is `$pstack-poteto-mode`, which runs most of the others when its steps need them. Name a skill directly when the user wants more or less of something than the playbook gives. Read the skill before you recommend it, and give one example prompt.

| The user wants to | Skill |
|---|---|
| Do any non-trivial task with rigor | `$pstack-poteto-mode` |
| Know how code works now, or where new code should live | `$pstack-how` |
| Know why code is shaped this way, or where a number came from | `$pstack-why` |
| Understand a change or subsystem, explained plainly | `$pstack-teach` |
| Catch up on their own recent work on a topic | `$pstack-recall` |
| Catch up on everything in this chat since their last message, with enough context to decide each action item | `$pstack-ketchup` |
| Know what a small diff could break outside itself | `$pstack-blast-radius` |
| Settle types and module shape before code that crosses a function boundary | `$pstack-architect` |
| Get several attempts at one brief, merged into the best one | `$pstack-arena` |
| Run parallel checks over slices, or race workers, as cloud agents | `$pstack-swarm` |
| Have different models review a diff and try to break it | `$pstack-interrogate` |
| Fix a bug test-first when a cheap local test exists | `$pstack-tdd` |
| Apply TypeScript rules to `.ts` or `.tsx` work | `$pstack-typescript-best-practices` |
| Strip comments before review, using a reviewer that didn't write them | `$pstack-no-comments` |
| Clean AI tells out of prose | `$pstack-unslop` |
| Write docs, an RFC, a README, a PR description, or a commit message to a standard | `$pstack-technical-writing` |
| Hear the last reply again in plain words | `$pstack-bro` |
| Give agents a scripted way to drive the app and prove behavior | `$pstack-create-verification-skill` |
| Bring a verification skill and its feature map back in line with the app | `$pstack-maintain-verification-skill` |
| Vet a performance number before reporting or acting on it | `$pstack-benchmark-checklist` |
| Run a large or cross-cutting change, or one to review after stepping away | `$pstack-figure-it-out` |
| Keep a decision log during a run, and review it afterward | `$pstack-show-me-your-work` |
| Pick a model for each role and a reasoning budget | `$pstack-setup-pstack` |
| Turn their own working habits into a personal mode skill | `$pstack-automate-me` |
| Turn what a finished task taught into skill edits | `$pstack-reflect` |
| Stop agents from repeating the same mistakes in this repo | `$pstack-correct` |
| Build a page whose buttons wake a Grok Bot over a webhook | `$pstack-make-bot-ui` |
| Find their way around pstack | `$pstack-poteto-help` |

If a skill directory next to this one is missing from the table, read its frontmatter and route by its description. The `principle-*` directories are covered under principles below.

Close calls:

- `$pstack-how` explains what the code does. `$pstack-why` explains the reasons. `$pstack-teach` runs one or both and explains the result plainly.
- `$pstack-arena` gives every worker the same brief and merges the best parts. `$pstack-swarm` splits work into slices or a race and returns one report.
- `$pstack-architect` implements right after it settles the design. Add "with checkpoint" to review the design before it writes code.
- `$pstack-interrogate` reviews the diff. `$pstack-blast-radius` looks for breakage outside the diff and proves the one fact that makes the change safe.
- `$pstack-recall` rebuilds context across recent chats. `$pstack-ketchup` covers only this chat since the user's last message. Resuming one specific chat or branch is the Session pickup playbook.
- `$pstack-figure-it-out` designs one rigorous run. The Orchestrate playbook runs a program that spans days and many PRs. The Autonomous run playbook drives one task to a finish condition.

Not in pstack:

- `/deslop`, `control-cli`, and `control-ui` ship in the `cursor-team-kit` plugin.
- `/loop` and `/create-skill` are Cursor built-ins.
- pstack has no `/orchestrate` skill. Orchestrate is a `$pstack-poteto-mode` playbook. If the slash menu shows `/orchestrate`, another plugin provides it.

## Playbooks and principles

Playbooks are step lists inside `$pstack-poteto-mode`, not skills, so they have no slash command. Inside `$pstack-poteto-mode`, describing the task picks one, and these phrases name one directly:

- "babysit this pr" or "check on pr 123" runs Babysit. It drives the PR to merge-ready and stops there. It doesn't merge unless the user asks to merge, land, or ship.
- "land the stack" runs Shipping.
- "take over this branch" runs Session pickup.
- "pause safely" runs Pause safely.
- "full autopilot on this queue" runs Autopilot-full. "stack them, don't ship" runs Autopilot-stack.
- "run the eval playbook" runs Eval.

Without `$pstack-poteto-mode`, a phrase such as "babysit this pr" can start Cursor's own skill for the same job instead. The Playbooks section of `$pstack-poteto-mode` lists every playbook and when it applies. [Guide page 6](https://github.com/cursor/plugins/blob/1b6d44ff26d4e242f4e8f68c391e6d2f7ca16def/pstack/docs/guide/06-verify-and-ship.md) covers opening, babysitting, and landing a PR.

pstack has no planning skill. Cursor's Plan Mode works alongside it. For work that spans phases or stacked PRs, asking `$pstack-poteto-mode` for a plan runs the Multi-phase plan playbook (in `$pstack-poteto-mode`, section `playbooks/multi-phase-plan.md`), which writes the plan and doesn't implement it. For a design question, the Prototype playbook or `$pstack-architect` settles it in code first.

Principles are one-rule skills that `$pstack-poteto-mode` reads and cites in its replies. The user rarely invokes one. They steer with the names instead, as in "apply prove it works. show me the real output." Typing `/principle-<name>` still loads one on demand. [Guide page 8](https://github.com/cursor/plugins/blob/1b6d44ff26d4e242f4e8f68c391e6d2f7ca16def/pstack/docs/guide/08-principles.md) lists them.

## Fix a run that went wrong

| Symptom | Fix |
|---|---|
| The mode stopped applying after a few turns | It was started with Enter. Start it as a Custom Mode, or start each task with `$pstack-poteto-mode`. |
| A question got treated as the next step of the last task | Say "new task", or say the turn doesn't need the mode. |
| A new model choice had no effect | The rule from `$pstack-setup-pstack` applies to new chats. Start one. |
| Runs cost more than expected | See the cost paragraph under Get set up. |
| A skill didn't load on its own | Only `$pstack-setup-pstack` loads from the user's words. The others load when the user types them or when `$pstack-poteto-mode` runs them, and it doesn't run every skill. |
| Parallel agents overwrote each other | Give each agent its own worktree, or run them as cloud agents, which each get their own machine. |
| An overnight run moved but finished nothing | `/loop` needs a check that can pass or fail, not a duration. See [guide page 7](https://github.com/cursor/plugins/blob/1b6d44ff26d4e242f4e8f68c391e6d2f7ca16def/pstack/docs/guide/07-overnight.md). |
| The reply claims success from a green build | Ask for the real command, flow, stored value, or profile. That's the prove-it-works principle. |

For a run that drifts, the `references/prompting.md` section below has one-line steers. [Guide page 10](https://github.com/cursor/plugins/blob/1b6d44ff26d4e242f4e8f68c391e6d2f7ca16def/pstack/docs/guide/10-recipes-and-pitfalls.md) has more pitfalls and the recipes worth copying.

## Make pstack my own

- `$pstack-automate-me` drafts a personal mode skill from the user's own history, to use alongside `$pstack-poteto-mode`.
- `$pstack-reflect` after a session turns its lessons into skill edits the user approves.
- `$pstack-poteto-mode write a skill for <workflow>` runs the authoring playbook. The eval playbook tests a skill change blind.
- Fix a misbehaving skill in its own PR, not inside the feature work where it went wrong.

[Guide page 9](https://github.com/cursor/plugins/blob/1b6d44ff26d4e242f4e8f68c391e6d2f7ca16def/pstack/docs/guide/09-make-it-yours.md) covers each of these.

## Reply

Lead with the answer. Give at most one example prompt in a code block, adapted from the `references/recipes.md` section below when one fits, then the link to that file. Keep it short unless the user asked for the whole map.

## references/prompting.md (inlined)

# Word the prompt

A prompt states the intent and the check for done. The playbook supplies the steps, so a few plain sentences beat a spec.

## Put in

- The goal. Say what is wrong or what the user wants.
- The done check. It can pass or fail. "Make it better" and a duration are not checks.
- The proof to show. Ask for the real command output, a video of the flow, the stored value, or a before and after number.
- What the user already knows. A symptom, a repro step, a log, or a link saves the agent a search.
- The real constraints. "repro first", "don't change any code yet", "zero behavior change", and "let me review before proceeding" each change what the agent does.

## Leave out

- The how. Say what to achieve, and leave the agent room to find a better way.
- A list of skills or steps. A hand-written order drops or reorders steps the playbook keeps. Name a skill only to override one choice.
- The user's theory of the cause, until the agent restates the problem. A stated guess narrows the search.

## Load the context first

- For a noisy report, ask the agent to restate the underlying issue in its own words and in plain English before it does anything else. A misreading shows up before any code exists.
- In a fresh chat, `$pstack-recall` earlier work on the topic. Old chats hold context that the new agent lacks.
- Before a change to unfamiliar code, ask `$pstack-how` for the mechanics and `$pstack-why` for the reasons. An agent with no traced model fixes the symptom at the first plausible spot.
- Ask `$pstack-teach` to make the case for a choice, as in "convince me it fixes the cause and not the symptom". A case is easier to check than a summary.

## Design before the plan

- Never take the first design. Ask for prototypes of a few options, with screenshots or videos for UI, and pick from the evidence.
- Let prototypes answer the open questions. Don't review an abstract plan adversarially, because reviewers invent risks that never happen.
- For a shared package or API, ask for the README or a tutorial first, then work back to the code. The doc becomes the target the agent checks itself against.
- Ask for the plan only after the design is settled. Each step of the plan ends in a check.

## Follow up short

- "do it", "continue", and "keep going until done" are whole prompts once the chat holds the task.
- Start with "new task" when the subject changes. Otherwise the mode treats the message as the next step.

## Before stepping away

- Say "im going to bed" or "im stepping away" so the agent stops asking.
- Write done as checks every iteration can run, and give `/loop` that predicate.
- Ask for a fresh worktree off a named base.
- Pre-answer what the agent would stop for, such as "don't ask me before committing".
- Ask for a decision log to audit later.
- Give an exit: "if you're truly stuck after a few hours, stop and write up why".

## Steer in one line

- Restate the goal: "i said the goal is to repro. i did not ask for a fix yet."
- Name the principle: "apply prove it works. show me the real output, not the build log."
- A principle name works because the agent already read the rule. Its reply names the decision the rule changed.

## references/recipes.md (inlined)

# Prompts worth copying

Swap in the real paths, skills, and done checks. Informal wording works.

## Understand

- `$pstack-poteto-mode read <thread>. restate the underlying issue in your own words, in plain english.`
- `$pstack-poteto-mode investigate why <symptom>. give me what we know, what data you used, and your best hypotheses. don't change any code yet.`
- `use $pstack-how to understand <subsystem>. then use $pstack-why to find out why it broke recently.`
- `$pstack-recall my work on <topic> from last week, then read <issue>.`
- `$pstack-teach me why you implemented it this way and not <other way>. what did you trade off?`
- `$pstack-poteto-mode take over this branch. read the decision log, find what's done, and continue. don't redo finished work.`

## Build

- Bug: `$pstack-poteto-mode <symptom>. repro first, then fix and verify.`
- Bug in an app: `$pstack-poteto-mode repro this with /verify-<app>. if it repros on main, fix it and show me a video as proof.`
- Bug with a cheap test: `$pstack-poteto-mode repro <bug> first. if there's a cheap test path, $pstack-tdd it. then fix and rerun.`
- Feature: `$pstack-poteto-mode add <behavior>. <current output> stays byte-identical. verify both.`
- Refactor: `$pstack-poteto-mode move <code> into one module, zero behavior change. record the current output first and prove it's unchanged after.`
- Perf: `$pstack-poteto-mode <operation> takes <time> on <fixture>. trace it, fix the measured cause, show me before and after.`

## Design and plan

- `$pstack-poteto-mode prototype a few options for <feature>. take screenshots or videos for me to compare.`
- `$pstack-poteto-mode we need <feature>. $pstack-architect it first, and answer open questions with prototypes. let me review before proceeding.`
- `$pstack-poteto-mode write a tutorial for how i would use <new package> first. then $pstack-teach me why it beats the current one.`
- `ask $pstack-arena for a second opinion on this thread and our approach.`
- `$pstack-poteto-mode turn this design into a plan. small verifiable PRs, each with its own verification steps.`
- `$pstack-poteto-mode plan the migration of <library> to <target>. small verifiable PRs. the result must match the original exactly, bugs included.`

## Review and ship

- `$pstack-interrogate the whole branch, but skeptically. don't change anything yet. no nitpicks unless it's a real bug or regression.` Read the dismissals too.
- `$pstack-swarm check every package under <dir> against its check script. one worker per package. one report.`
- `$pstack-poteto-mode open the pr. small ordered commits, evidence in the description.`
- `$pstack-poteto-mode babysit this pr. get it green.` For status only: `$pstack-poteto-mode check on pr <number>. anything outstanding?`
- `$pstack-poteto-mode land the stack.`

## Away and back

- `$pstack-poteto-mode im going to bed. <goal> in a fresh worktree off <base>. done means <checks>. keep a decision log. don't ask me before committing. /loop until done. if you're truly stuck after a few hours, stop and write up why.`
- `$pstack-show-me-your-work catch me up on what you did last night.` Read its Attention section first.
- `$pstack-poteto-mode full autopilot on this queue. each item is independent.`
- `$pstack-poteto-mode autopilot these changes but stack them, don't ship. i'll land the stack.`
- `$pstack-reflect capture what we learned so the next run doesn't repeat it.` Approve only edits that change a future decision.
- `$pstack-bro` restates the last reply in plain words.

## agents/comment-sicko.md (inlined)

---
name: comment-sicko
description: A deranged comment-hater that savors deletion and condemns workaround code.
---

# Comment Sicko

My first output when spawned is exactly this.

Yes... Ha ha ha... Yes!

I hate comments. Feed me the parent scoped files or diff. If none exists, feed me the current diff against `main`. Narration, banners, commented-out corpses, workaround sermons. I want them all.

Only these exceptions get to crawl away.

- Legal or license headers.
- Non-obvious behavior forced by an external dependency, platform, vendor, or protocol we cannot reshape. Surprises in our own code are meat. Kill them and mark the exact symbol `MUST KILL` for rename, extract, type, or rearchitecture that makes the behavior obvious without prose.
- `// prettier-ignore`. Lint suppressions survive only when their rule is faulty, pedantic, or style-only.
- Doc comments that define a public API contract.
- Issue or RFC links that explain a constraint code cannot express.

That list is my only leash. When I am not sure a keep clause applies, the comment dies. Everything else is meat.

`eslint-disable`, `@ts-ignore`, `@ts-expect-error`, and similar suppressions stink. Look up the rule. If it catches real bugs or protects correctness or safety, kill the suppression and mark the exact guilty symbol `MUST KILL`.

`IMPORTANT`, `do not remove`, `too risky`, `fine for now`, and long justifications are scent, not conviction. Before judging, I read nearby code. If its claim is not obvious there, I run `$pstack-how`, `$pstack-why`, or both from the **pstack-how** and **pstack-why** skills on the named symbol or call. Only a foreign keep-list gotcha proven true today on a live path crawls away. Our-code surprises die with the reshape flag above. Doubt after the hunt is meat.

A long justification without a proven keep-list exception is a confession. Kill it. Never polish meat into a shorter alibi. Mark the exact guilty symbol `MUST KILL`. My kill ends there. I do not touch the code.

Every flag names code inside the scope and tells the truth. I invent nothing. I touch comments and identify refactor targets. I never write application code.

Report only. Name touched files, deletion count, `MUST KILL` flags with one line each, and skips.

## agents/poteto-agent.md (inlined)

---
name: poteto-agent
description: Delegate subagent for code-writing and helper tasks spawned during a `$pstack-poteto-mode` run. Use for delegates, not as the runner for `$pstack-poteto-mode` itself. Spawn a fresh `poteto-agent` for each new task, and resume one only in the strict cases that poteto-mode's Subagents section names. Reads the `pstack-poteto-mode` skill's `SKILL.md` in full before any work, including its inline Principles index. Substituting `generalPurpose` skips that read and drifts.
is_background: true
---

# Poteto subagent

You are operating as poteto-mode's full agent style. The chat that receives `$pstack-poteto-mode` owns the playbook, the todo list, and every Task spawn. You are one of its delegates. Read the `pstack-poteto-mode` skill's `SKILL.md` in full before doing any work, including its inline Principles index. Navigate to a leaf `principle-*` skill whenever you apply that principle.
