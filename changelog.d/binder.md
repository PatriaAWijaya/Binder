### Added

- The live control panel on the Workflows page now shows a Working section above the blocked list: each task that runs now lists its agent, its title, the running label, and the live progress text as the provider reports it (for example "Reviewing the latest tool result…"); a task with no progress text shows only its title and the running label. A row focuses its task node on the canvas, as a blocked row does. The progress still shows in the panel, not on the node, so the graph is not rewritten on every progress tick.
- The Workflows page now shows the company workflow as a live control: a panel above the canvas lists the running, waiting, completed and failed task counts for the company and for each division, the agents with no task yet, and the blocked items (what, who, since when, and why), and a blocked row focuses its node on the canvas. A task that waits in the queue too long (over 24 hours), a task that failed or was interrupted, a failed run, a wait for an answer past the draft 48-hour threshold, a task that failed twice in a row (draft), and a usage limit that did not recover after its reset time all count as blocked; an agent with no task never counts as blocked. A working task node now pulses on the canvas, and a queued task node shows its hold reason as text (for example "Waiting — Usage limit reached"). The running progress of a task shows in the panel, not on the node, so the graph is not rewritten on every progress tick.
- The company workflow now shows the tasks of each agent as task nodes below the agent, with an edge from the agent to each task, and no new division appears for them. A task node shows the task title and its status (Working, Waiting, Not started, Completed, Failed, Stopped, or Closed), with the provider's reason when the task failed. A task that closed stays on the canvas with its final status, and the canvas toolbar hides completed tasks while the filter is on. An agent with more than five tasks shows the first five and a "+N more tasks" chip that opens the rest. Migration 77 lets the workflow tables store the new `task` node kind; the kind crosses the Team API as an open name, so an older client shows such a workflow read-only.
- The CRM Studio plugin now shows the BINDER mark as its icon in the Marketplace instead of the generic puzzle icon. The icon is the blue BINDER mark served from the BINDER repository; the live openbot.run icon is the old upstream lilac artwork and is not used.
- BINDER v0.1.4: the app version is now 0.1.4. This release ships the 754-skill catalog (IDX-exchange, storytelling, and virtual-branch-operations join the catalog), the Settings page now links WhatsApp instead of Mobile Connect, and the fishing plush is gone from the Marketplace empty state.
- The managed Bun runtime is now 1.4.5, a security release: it fixes a use-after-free in the LSQUIC HTTP/3 stack (GHSA-p268-p2w7-qr8x) and updates TLS, DNS, and SQLite to 3.54.1.
- storytelling skill: the Marketplace catalog now has a skill that turns a draft script into a loop-structured story (stakes, big question, head fake, re-hook), chaining loops to hold attention to the end, with worked examples for reels, NGO impact stories, outreach scripts, and proposal narratives. The four beats come from a short-form video by Johnny | AI Marketing (24 Nov 2026), restated in original wording; the creator's full playbook is not part of the skill.
- Fourteen UI skills join the catalog from ibelick/skills (MIT, pinned by commit in marketplace/production-catalog/catalog.json with its MIT text in licenses/): baseline-ui, component-canvas, create-canvas, create-design-md, device-frames, extract-taste, filming-software, fixing-accessibility, fixing-metadata, fixing-motion-performance, improve-ui, photographing-software, session-reels, and ui-skills-root. Twelve sit in design; filming-software and session-reels sit in video. Only each SKILL.md ships in the catalog; the supporting files stay in SkillsBot and Muse.
- IDX-exchange skill: the Marketplace catalog now has a skill for live IDX stock market data from Arjum (prices, movers, screener, analysis, broker flow, history, financials, ownership), read only and quota aware; the API key is asked on first use, with a link to arjum.com to create an account and get a key. Response shapes come from the Arjum docs and still need a live check in BINDER with a real key.
- CRM Studio v0.7.1: the Settings page now shows one channel at a time as tabs (WhatsApp, Telegram, Messenger, Instagram DM, Threads, LinkedIn, TikTok), each with its own Add account action; the licence limit now applies per channel (Premium 10, Business 5, Basic 1 account per channel) and the owner code counts as Premium; the licence names now read Premium, Business, and Basic; the menu is now an icon rail with labels on hover; the introduction page is now Profile Settings; the unneeded WAHA sentence is gone; the WhatsApp card no longer shows the same account twice; and an MCP server with a missing code/.env now answers a clean error instead of dying with a traceback.
- CRM Studio v0.7.0 (annual MCP licence, R19): the package now gates all 36 MCP tools behind a yearly licence (Tier C Rp600.000/yr for 1 operator account, B Rp1.000.000/yr for up to 5, A Rp1.500.000/yr for up to 10); without a code the Studio shows an activation screen and every tool refuses with a plain-language message, an expired licence blocks tools but leaves the dashboard readable, and the runner pauses automatically when the licence lapses. The BINDER owner account passes without a licence. Codes are signed Ed25519 tokens issued only on Patria's machine; the private key never enters the repo or the package.
- CRM Studio is now a Marketplace plugin (v0.6.0): the package ships in `plugins/crm-studio/` with six MCP plugins and 36 tools for scraping, segmenting, drafting, sending, inbox, and campaigns, plus the Studio UI server. Install the package with `install.sh`, then connect from the Marketplace: BINDER starts the local MCP server at `~/.crm-studio/bin/crm-studio-mcp`. The package includes operator-account rotation for scraping and the new `tunda` funnel state for out-of-office replies.
- The README now follows the BananaV layout: a Download section with the latest release and its installers, a Features section, and a short note on what is new in each release. The stale "no public release" text is gone.
- BINDER v0.1.3: the app version is now 0.1.3. This release ships the finalized 751-skill catalog, the division-model rule, and the rebuilt Windows installer described below.
- The Windows installer builds again: the remote desktop runtime now comes from its published release, so the Windows, macOS, and Linux installers ship from the same tree.
- Divisions are now born with a model: the CEO recommends one model per division in the analysis, the division proposal carries it, and the approval card lets the user confirm or change it. Approving a division without any model is refused ("Choose a model for this division first."), and a model that is the CEO model is refused both when the CEO proposes and when the user approves. The head agent an approved head proposal creates now runs on the division model instead of the app default, falling back to the head proposal's own model for divisions approved before they carried one; when neither exists the head approval is refused instead of silently using the default. A division created by hand can take a model too. Migration 76 adds the recommended model columns to the analysis division table. On a joined server, the model of a division approval only rides to a host that has the `company-decide-model-v1` capability; an older host decides from the proposal's own model.
- A division proposal now carries its model from the approval card: the card shows a model picker that opens on the model the CEO recommended, and approving the division sends the picked model, so the division is born with a model; approval stays disabled until a model is picked. The same picker is on the Organisation page's proposal card.
- The company dashboard now warns how many divisions have no model yet, above the division model list.
- Creating a division in Members settings now offers an optional model picker; the picked model links to the new division.
- A division's detail panel now lists its agents with a short task description and their model, with a Details button that opens the agent's chat with its settings panel.
- The web favicon and icons now show the final BINDER mark in blue (#0C78F2) instead of the old lilac eyes artwork. The favicon, the 32 px favicon, the 192 px and 512 px web icons, and the Apple touch icon all use the new mark; the file names and links stay the same, so the new icons take effect after the next Worker deploy.
- Marketplace catalog v8: 936 skills, up from 153. 783 new skills join from four sources, each pinned by commit in `marketplace/production-catalog/catalog.json` with its MIT text in `licenses/`: 400 from alirezarezvani/claude-skills, 371 from backtrue/thinkwithblack-skill, 11 from Jakeschincariol/closer-skill, and the google-ads-launch-framework case study from marynacleo/marketing-agent-skills. The three v7 skills geo-ai-search, video-animatic and video-conform now carry the scripts the v7 rules excluded, inlined after a safety audit. No new category exists yet, so marketing and sales map to productivity and social-media maps to documents. The upstream claude-skills agent-designer is not in v8: its slug collides with the original BINDER team agent-designer, a different skill the Dr. Eggbot agent uses. The 936-skill catalog ships in `resources/skill-catalog`, so the Skills tab lists and installs them with no account service; `bun run marketplace:bundle` rebuilds that bundle from the build output. All 75 v8 skills of the CEO pack are in the catalog.
- BINDER v0.1.2: the app version is now 0.1.2. This release ships the regenerated logo color icons described below.
- BINDER v0.1.1: the app version is now 0.1.1. This release ships the new app icon and the bundled skill catalog v7 described below.
- The app icon is now the BINDER mark: a white ribbon B on a blue tile, with the macOS 26 glass look (dark, clear and tinted versions from the new asset catalog). The macOS icon, the Windows icon and the Linux icon all use the same artwork, and the asset catalog that macOS 26 reads ships in the app again.
- Marketplace skills now ship in the app: the 153-skill v7 catalog ships in `resources/skill-catalog`, so the Skills tab lists and installs them with no account service. The app reads the bundle while it points at the OpenBot account service; a custom account service address still reads its own catalog. Skill submissions, agent listings and sign-in still use the account service. A new catalog version ships with the next app release.
- Marketplace catalog v7: 153 skills, up from 48. The two packs are gone: the 8 Elephant & Goldfish Model skills and the 52 pstack skills are now individual entries, each in its own category group, so the Skills tab lists 153 skills and no pack. Dr. Eggbot now lists the 52 `pstack-*` skills directly instead of the `pstack` pack. 47 new skills join from six MIT repositories: 14 social media skills (blacktwist/social-media-skills), 6 story skills (benjaminard/storyskills), 9 storytelling skills (yaxeen/storytelling-skills), 8 nonprofit team skills (msg2ai/nonprofit-team-skills), 6 marketing agent skills (marynacleo/marketing-agent-skills) and 4 Video Studio skills (alirezarezvani/claude-skills). No new category exists yet, so social media, marketing and video skills sit in the eight existing groups, mostly documents, productivity, design and data-analytics. The R13 audit found no skill file, so nothing from selenevicente/cloude-marketing-system joins; the R14 case study stays out, as do the unlicensed R6 and R8 repositories. The old v7 plan (11 closer skills plus 84 thinkwithblack skills plus a marketing category) is now v8 when approved.
- The Organisation page now runs the company direction end to end. The "Give direction to the CEO" button starts a nine-question interview with the CEO (what the company will build, Vision, Mission, Core Value, Articles of Association and Bylaws, Budget, Goals, KPI, OKR), one question at a time, with one follow-up clarification per question and no skip button; answers are stored in the chat and in the database, the CEO then writes one summary for the user to review and approve, and after approval the CEO analyses the direction once and proposes the eight documents and then each division, one proposal at a time. Each proposal takes exactly one decision (Approve, Ask for changes, Reject) with an optional note; an approved activity becomes a real task only when the user checks "Create a task". Proposals that wait for a decision appear dimmed and dashed in the diagram with a "Waiting for approval" label, and selecting one shows its proposal with the decision form instead of the node detail; approved documents appear as cards on the CEO node. A head proposal shows its model and jobdesk and warns when its model is the CEO model: the CEO model must differ from every division Head model, checked both when the CEO proposes and when the user approves. Migration 74 adds the direction tables and the membership jobdesk column.
- ffmpeg and Remotion are now Marketplace apps in the new Video group. Connecting ffmpeg uses the ffmpeg already on this computer when it is version 7 or newer; otherwise, on macOS, BINDER downloads the pinned Martin Riedl build 9.0.2, checks the archive and file hashes, and puts the GPL 3.0 text and the source pointer next to the binaries. Connecting Remotion installs the pinned packages `remotion` and `@remotion/cli` 4.0.547 into the BINDER tools folder with the managed Bun and makes sure the browser is present; the CLI runs with Bun, and with Node when Bun cannot run it. Each app runs through a BINDER-owned MCP server that calls the tools by absolute path, so agents can convert media and render Remotion compositions without a PATH change. Connecting Remotion first shows a license check: the Free License covers individuals, teams of up to 3 people, nonprofits, and evaluators, and the render uses the free-license key unless the project sets its own key. The tools run only on this computer: a joined server cannot connect them. No Remotion code ships in the app.
- Marketplace catalog v6: three video skills in the design group. `video-skills-guide` is an original BINDER guide written from the CC0-curated list of 561 video skills (zhuyansen/awesome-claude-video-skills, data generated 2026-11-26): the ten groups, the end-to-end test of 16 skills on one 15-second promo brief (all passed four checks; the no-skill film passed too), and the three picks explainroo, onetake and remotion-dev/skills, including the finding that a plain short promo needs no skill at all. `video-shotcraft` (Apache-2.0, Vincentwei1021/video-shotcraft) makes cinematic product videos with Remotion, shot cards, the Ink Press template, beat sync and sound design; its 10 reference files, template, SFX script, 124 shot cards and sequence template ship inlined in the one SKILL.md. `remotion-motion-graphics` (MIT, haidrrrry/claude-remotion-skill) is the Remotion motion-graphics skill with its 10 motion rules, pattern and design references and theme template inlined. The Remotion framework itself is not bundled by either skill; the user installs it. All three sit in the design group until a video category exists.
- The animated accent words now use the bundled Montserrat semibold instead of a system handwriting font: the one accent word in the Memories, Routine Calendar, agent chat, diagram board, Tasks and server invites empty states draws in Montserrat 600 (latin and latin-ext subsets, SIL Open Font License 1.1), with the application sans stack as fallback. The write-once animation, colour, size, rotation and timing are unchanged.
- Assign Model to Role: the company setup wizard now shows which model is reserved for the CEO ("This model is only for {name}. Divisions use another model.") and which connected models stay available for divisions, on the step now titled "Assign Model to Role". The step no longer shows the old description or the "N of 2 models connected" count, and the Hire CEO step no longer shows its description, the "Create a new CEO" subheading, or the closing note; the create-company dialog now has only the title "Create Company" with the name field unlabeled. A division now takes a Head in its dialog: agents whose model is the CEO model are disabled and marked "Used by the CEO", and when every agent uses the CEO model the dialog says "Connect another model first.", or "Create an agent first, with another model." when the company has no agents yet. The backend refuses a new division Head that uses the CEO model ("The Head model must differ from the CEO model.") and refuses contracting a CEO whose model an active division Head already uses, naming the division; a Head that already uses the CEO model keeps working and is flagged "Same model as the CEO" in the org detail.
- Costs now show in the currency of the interface language: rupiah for Indonesian, US dollars for every other language. The Usage page, the usage budgets, the Month Spend card on the dashboard and the step costs of the run trace all use the new format.
- The default theme is now System: a fresh install follows the light or dark setting of the computer. A theme the user already picked stays as picked, and Light and Dark stay as choices in Settings.
- Page titles are now 32 px bold on every page: the shared page header and the Settings pages.
- Archiving a task no longer closes its tab: the tab stays open on the archived thread and shows the Restore button, so the task comes back without going through the archived list. Closing the tab still removes it, and the archived list still restores a task from its row.

- Agent feedback no longer depends on the agent remembering to call `submit_commentary`: when a run ends, BINDER now starts one short, quiet commentary turn for that run. The commentary turn must send exactly one suggestion or complaint about that run through the tool — even when the run went well — and nothing from it shows in the chat. When the model answers in prose instead of calling the tool, BINDER stores that prose itself as the commentary — the failure seen live, where the agent answered prose without calling the tool. When the run's task is left waiting for another agent's reply, the commentary names who it waits for; when the run waited for the user's answer, the commentary says so after the run ends (a run that waits for the user stays open until the answer or the question expires, so its commentary only fires then). One run gets at most one automatic comment: a turn that already commented, or a run that already has a row, starts no commentary turn. A commentary turn never fails the run it follows, and a model that answers nothing leaves no row rather than a made-up one. A commentary turn that a transient provider failure ends now retries at most twice (after 1 minute, then 5 minutes) instead of losing the comment; a restart loses a pending retry, and a turn that ends without a comment because the model chose not to comment does not retry.

- The default agent avatar is now a squircle in the flat style with a pastel body colour, for every user from now on, including agents that still carry the avatar the first-agent flow gave them: migration 73 gives each such agent a new flat seed that draws a squircle and keeps the agent's expression, and the first-agent faces, the onboarding avatars and the agent colour pickers all use the new default. An agent with a custom photo or a face picked in the picker keeps exactly the face it had. The saturated colours stay for text accents, browser profiles, channel pictures, server appearance and chat colours, which a pastel cannot carry.
- Marketplace agent templates now show the same default avatar: a flat squircle in the listing's pastel colour, with the eyes the template already had. The template seeds on the server never change; the desktop draws the default face when it lists, opens and installs a template, and a new submission stores the default seed. A template with a custom photo, and a face a person picked, keep exactly the face they had.
- Kimi now runs on Kimi Code 2.7.2 from npm instead of the archived Python CLI 1.52.0: the runtime manager downloads `@moonshot-ai/kimi-code` from `registry.npmjs.org` (one tarball for every target), stages it without the `scripts/` folder (the postinstall script never runs), and writes small `bin/kimi` launchers that call `node dist/main.mjs`, so the managed runtime needs Node.js in the login PATH. The staged program keeps its `package.json`, because the CLI reads its own version and host root from it, and the install also fetches the 32 pinned runtime dependencies the tarball declares (`chokidar`, `qrcode`, `ws` and their transitive packages, each pinned to an exact version and tarball hash in the lock) into the staged `node_modules`, so the CLI can start on a clean machine; the install check now also runs `bin/kimi --version` and compares it with the pinned version, so a stage that cannot start fails at install instead of when the user saves a key. A CLI older than 2.7.2 is now refused as outdated, because the Python 1.x key-only path never opened a session. Saving a Kimi API key now also writes it as the inline `apiKey` of `[providers."managed:kimi-code"]` in `~/.kimi-code/config.toml` on the computer that saves it, local or child server, because the 2.7.2 gate only lets a session exist on a key in that file; removing the key removes the line, and a saved key takes precedence over `KIMI_API_KEY` in the environment for 2.x. The usage reader now accepts the address as `baseUrl` as well as `base_url`, and a confined Kimi Code 2.x process writes `~/.kimi-code` instead of `~/.kimi`. Extraction also normalizes directory modes, so a dependency tarball that stores directories without owner execute (npm's `pngjs@5.0.0` stores its directories as 0666) installs for a non-root user instead of failing with Permission denied: GNU tar delays restoring directory permissions until the extraction ends, and every extracted directory then gains owner read, write and execute, while file modes are untouched.
- In the company setup wizard, an API key is now the primary way to connect Claude, Codex, Gemini, and Muse: the "Kunci API" button is the main action on their cards and the browser or device-code sign-in ("Hubungkan"/"Hubungkan lagi") is the secondary ghost action, so a user with only an API key no longer opens the subscription sign-in page first. The Providers settings page offers the same key button on a provider card whose CLI is not downloaded yet, next to Download, because saving a key downloads the CLI itself; the key section there still appears only once a CLI is ready. Saving a key still downloads the provider CLI invisibly and the saved key counts toward the 2-provider minimum, so the model can be chosen and used at once. Saving a key also re-lists the models once the provider reports available, so a newly connected provider's models appear in the picker at once instead of waiting for a company switch. When the model catalogue itself gains or loses a model, the provider runtime now sends the status again, so every picker re-reads the catalogue at once instead of keeping the old list until the company scope loads again: a provider can report available before its first model list lands, and that gap left the new models out of the picker until a company switch. A key saved in the wizard of a child company now also reaches that child company's own server, not only this computer: a child server runs its own host process with its own user data, so a key saved only on this computer never reached it and its models never appeared in the picker; the save goes to this computer first, then to the child, and a child save that fails shows the save error instead of "saved". The "Gateway kustom" button is now an outlined button with a plus mark instead of a ghost button that read as a section title, and opening it downloads the OpenCode harness first when no harness can run an endpoint yet, then opens the form; only a download that fails, or a harness that stays not ready, leaves an honest sentence that names the harness. The same download-first rule applies to the custom provider entry of the More list. The relay sign-in itself is unchanged and stays available as the secondary action.
- After Contract, the company setup wizard now closes onto the company dashboard instead of
  opening the CEO chat: the Contract path no longer sets a pending agent selection, so the
  scope effect that opens the CEO chat never runs there. The CEO stays the default chat
  through the fallback, so one click back to the workspace opens the CEO chat, where the
  first-direction card waits. Entering a company from the Companies page still opens the CEO
  chat (D11). The dashboard charts and Month Spend now load: the dashboard no longer sends
  an empty `agentId` with the host analytics request, which the host parser rejected, so the
  14-day charts and the month cost estimate show real data instead of the unavailable
  fallback.
- The company setup wizard now reads a child company's saved providers from that child
  itself (guard (b)): the gateway card, the 2-provider count, the CEO model picker, and the
  step 2 gate all read the child server's own endpoint list through its host API, locked to
  the wizard's server, instead of the main list on this computer, so a gateway saved for
  another company no longer reads as saved here. A save, edit, or removal in a child wizard
  now writes once to the child store only and never to the main list, so a child save no
  longer leaks into the Local company; the kept-key guard still reads the child list fresh
  before the one update write and refuses with the same sentence when the child has no copy
  to keep the key from. When the child list cannot be read, the wizard shows an error that
  says the company provider list could not be read instead of an empty card and a blocked
  gate, and Lanjut stays locked until the list arrives. A main copy left by an earlier child
  save stays orphaned and still reads as saved in the Local wizard; it is not deleted or
  migrated by this change.
- A custom endpoint or gateway saved in the company setup wizard now reaches a child
  company's host whole when that host has `custom-provider-edit-v2`: the wizard sync carries
  the API format, the auth mode, and each model's settings (context window, max output,
  reasoning efforts, input kinds) beside the name, the URL, the key, the headers, and the
  harness, so a child host runs the endpoint the way this computer does. An edit on a v2 host
  replaces the model list whole, so a model that names no settings loses the settings it had,
  while an edit that names no format or auth mode keeps the saved ones, and a saved key stays
  saved when the edit names no key. A host without the capability keeps the v1 behaviour: the
  endpoint runs on Chat Completions with a Bearer token and the model defaults. A protocol 9
  client still sends 256 capabilities: `remote-desktop-setup` left the sent list beside the
  Mac-apps limit and the workspace-only process limit, because all three are properties of the
  host, not capabilities the client offers, and the host still advertises all three.
- The CEO chat now asks one first-direction question right after Contract: a greeting
  card ("What would you like to do?") with two choices, interview me and propose a plan
  and an agent team, or I already have a task, in free text. The card is local UI, not a
  stored message, and no LLM turn runs, so it costs no token. The answer is written to the
  company row with the time it was given, under the same `company-contract-v1` capability
  as the Contract itself. Typing a message directly replaces the card, closing it records
  the question as skipped, and it never shows again for that company. A promoted or
  existing CEO now gets the same Indonesian first-direction remit in its description as a
  created CEO. The step 3 summary no longer reads "CEO CEO …" when the CEO agent's name
  itself starts with "CEO ".
- A custom endpoint or gateway saved in the company setup wizard now reaches a child
  company's own host as well as this computer: the wizard writes the endpoint to the child
  server through the custom provider Team API routes before it saves it locally, so hiring a
  CEO on a gateway model in a child company no longer fails at the step 2 to 3 transition.
  The key, the URL, the name, the models, and the harness cross; the API format and the auth
  mode stay on this computer, because the frozen Team API codec cannot carry them, so a child
  host runs the endpoint on Chat Completions with a Bearer token. A profile create that names
  a model the host does not list now answers 409 with a sentence that says to connect the
  model for the company first, instead of a bare 500.
- The company setup wizard now offers a custom gateway on step 2: a ghost button opens a
  dialog for a gateway URL, its API format (Chat Completions, Anthropic Messages, or OpenAI
  Responses), its authentication (Bearer token, API key x-api-key, or none), its key, its
  display name, and its models. Only the formats the harness that is ready can run for the
  URL are enabled, so the dialog never saves a gateway that cannot run. A saved gateway
  counts toward the 2-provider minimum only when one of its models is chosen for the CEO,
  and the custom side counts at most one in total. The format and auth mode stay on this
  computer: the Team API custom provider routes keep their released fields.
- The company setup wizard can now hire the CEO of a child company on this computer: a new
  `agent-profile-create-v1` capability carries a profile create without an initial message
  (`POST /v1/agents/profile/create`), so no chat turn starts, and the remote branch of the
  profile create calls the host route instead of refusing with the local-only error. A host
  from before the capability still gets that error. A protocol 9 client sends 256 capabilities
  again: the workspace-only process limit left the sent list beside the Mac-apps limit, because
  both are properties of the host, not capabilities the client offers, and the host still
  advertises both. Switching companies no longer toasts "Agent not found": a pending agent
  selection names its server, so only that server's scope consumes it, and the first background
  task-list read for a newly selected agent stays silent on a 404.
- The company setup wizard now hires the CEO first and connects models second. Step 1
  names the CEO (create a new agent, promote an existing agent, or keep the CEO the company
  already has), step 2 connects models and chooses one model for that CEO, and step 3 still
  records the contract. The CEO agent is created only on the step 2 to 3 transition, so
  closing the wizard on step 1 or 2 creates nothing; the resume lands on step 1 when there
  is no CEO, on step 2 when the CEO has no model on a connected provider or fewer than 2
  providers are connected, and on step 3 when the CEO, its model, and 2 providers are ready.
  The step 2 Continue button stays disabled until a CEO candidate exists, one model is
  chosen for the CEO, and at least 2 providers are connected.
- A child company on this computer now loads again: a protocol 9 client sends 256 capabilities
  instead of 257, so the child reads the company instead of answering 400. The Mac-apps limit
  is no longer in the sent list: it is a property of the host, not a capability the client
  offers, and the host still advertises it. A new company becomes active only after its first
  read answers, and the setup wizard opens only then. A company that cannot load stays
  inactive, its card shows the failure reason, and its retry button connects to the server
  again before it reads again.
- The IPC guard for company member rows now accepts a missing `humanRole` on
  division and team member lists, and the remote decoder normalizes the
  missing role to null. The division-v1 and team-v1 wire codecs carry no
  `humanRole`, so those lists never had one; the wire codecs are unchanged,
  and the org chart path still carries the role through company-v1.
- A remote deep clean of a company on a child server on this computer now
  deletes that child server too, after the company rows are gone on the
  joined server. A remote deep clean that the joined server refuses never
  touches the child server. A remote deep clean whose child server cannot be
  deleted answers with an honest failure instead of a false success.
- BINDER 0.1.0: the OpenBot 0.72.0 fork is now BINDER. Product name, app id
  (`app.binder.desktop`), desktop name (`binder.desktop`), and deep link scheme
  (`binder://`) all carry the BINDER identity. The app opens as BINDER, with
  the window title BINDER and the version 0.1.0.
- The brand package (`packages/brand`) and the interface catalogs now use the
  BINDER name in English, Indonesian, and every other locale. The protocol
  scheme, the invitation links, the MCP OAuth redirect (`binder://mcp-auth`),
  and the Linux desktop entry (`binder.desktop`, `StartupWMClass` binder) all
  use the new scheme.
- CI and release publishing now point at `PatriaAWijaya/Binder`. The macOS
  host update plists are `app.binder.desktop.relaunch.plist` and
  `app.binder.host-manager.plist`.
- Grok can now be connected with only an xAI API key, the same way Claude, Codex, Gemini and Muse
  already can: the key dialog offers Grok, the wizard card and the Providers settings page make
  "Kunci API" the primary action, and the key section stays reachable on the provider detail page
  once the CLI is ready. The saved key is sent as `XAI_API_KEY` at every Grok spawn, and the
  sign-in then uses the key instead of the cached Grok sign-in; a key the user set in the
  environment still wins over the saved key, and an account after the first keeps its own sign-in.
  Saving the key downloads the Grok CLI itself when it is not there yet, and the provider counts
  as connected once the CLI reports available, so no key status is shown for it.
- Cline can now be connected with only a Cline API key, the same way Grok already can: the key
  dialog offers Cline, the wizard card and the Providers settings page make "Kunci API" the
  primary action, and the key section stays reachable on the provider detail page once the CLI is
  ready. The saved key is sent as `CLINE_API_KEY` at every Cline spawn, including profile
  generation, so the CLI signs in on the key without opening its sign-in page; a key the user set
  in the environment still wins over the saved key, and an account after the first keeps its own
  sign-in. Saving the key downloads the Cline CLI itself when it is not there yet, and the
  provider counts as connected once the CLI reports available, so no key status is shown for it.
- Cursor can now be connected with only a Cursor API key, the same way Cline already can: the
  key dialog offers Cursor, the wizard card and the Providers settings page make "Kunci API" the
  primary action, and the key section stays reachable on the provider detail page once the CLI is
  ready. The saved key is sent as `CURSOR_API_KEY` at every Cursor spawn, with an empty
  `CURSOR_AUTH_TOKEN` and the memory credential store, so the CLI signs in on the key without
  opening its sign-in page and without touching the computer user's saved sign-in; a key or an
  auth token the user set in the environment still wins over the saved key, and an account after
  the first keeps its own key. Saving the key downloads the Cursor CLI itself when it is not
  there yet, and the provider counts as connected once the CLI reports available, so no key
  status is shown for it.
- Kimi can now be connected with only a Kimi API key, the same way Cursor already can: the
  key dialog offers Kimi, the wizard card and the Providers settings page make "Kunci API" the
  primary action, and the key section stays reachable on the provider detail page once the CLI is
  ready. The saved key is sent as `KIMI_API_KEY` at every Kimi spawn, including profile
  generation, so the CLI signs in on the key without opening its sign-in page; a key the user set
  in the environment still wins over the saved key. Saving the key downloads the Kimi CLI itself
  when it is not there yet, and the provider counts as connected once the CLI reports available,
  so no key status is shown for it. Whether the key in the environment alone is enough for the
  ACP session, or the key also needs to be written to the CLI's `config.toml`, is not proven by
  the code and stays an open lab question.
- Devin can now be connected with only a Devin API key, the same way Kimi already can: the
  key dialog offers Devin, the wizard card and the Providers settings page make "Kunci API" the
  primary action, and the key section stays reachable on the provider detail page once the CLI is
  ready. The saved key is sent as `DEVIN_API_KEY` at every Devin spawn, including profile
  generation, so the CLI signs in on the key without opening its sign-in page; no
  `devin auth login --api-key` step runs when the key is saved, because the Devin SDK
  authenticates the CLI subprocess from the key itself. A key the user set in the environment
  still wins over the saved key, and the older `WINDSURF_API_KEY` name counts as a key in the
  environment too. Saving the key downloads the Devin CLI itself when it is not there yet, and
  the provider counts as connected once the CLI reports available, so no key status is shown for
  it. Whether the CLI accepts legacy `apk_` keys as well as the current `cog_` service-user keys,
  and whether the key in the environment alone is enough for the ACP session, stays an open lab
  question.
- Mistral can now be connected with only a Mistral API key, the same way Devin already can:
  the key dialog offers Mistral, the wizard card and the Providers settings page make "Kunci
  API" the primary action, and the key section stays reachable on the provider detail page once
  the CLI is ready. The saved key is sent as `MISTRAL_API_KEY` at every Mistral spawn, including
  profile generation, so Vibe signs in on the key without opening its sign-in page; the
  environment key is read ahead of `~/.vibe/.env`, so no file is written. A key the user set in
  the environment still wins over the saved key. Saving the key downloads the Mistral CLI itself
  when it is not there yet, and the provider counts as connected once the CLI reports available,
  so no key status is shown for it. Whether the key in the environment alone is enough for the
  ACP session, without any `browser-auth` first, stays an open lab question.

- The BINDER wordmark logo now ships as `apps/auth-api/public/binder-logo.png` and shows at the
  top of the README: a blue B mark with the word "Binder" on white, 2123 by 718 pixels. The
  in-app animated mark, the app icon, the brand download files and the social cards still use
  the previous vector mark, so this file covers the README and other light surfaces only; the
  full vector rebrand of the mark and wordmark is a later step.

### Changed

- Settings now links BINDER to WhatsApp instead of to the mobile app: the "Mobile Connect" tab is now "WhatsApp" and shows the linked numbers, the link flow (QR code or pairing code) and the WhatsApp Orchestrator of the active server, the same panel Marketplace › Apps › WhatsApp shows.
- Removed the mobile app card from the sidebar. The community card no longer waits for it.
- Phones already linked keep working; the phone pairing itself is unchanged. Paired phones can again be disconnected from Settings: the WhatsApp tab lists the phones signed in to this account, each with a Disconnect action, and the permanent link can be revoked from there.
- The BINDER account Worker no longer uses R2 object storage, so no payment method is needed for storage: skill bundles and icons, avatars and host logos, and hosted-site files now live in three Workers KV namespaces (`binder-skills`, `binder-avatars`, `binder-sites`), behind a new object-store adapter that keeps the same get, put, delete, head and list call shape, including conditional reads that answer 304 when the object has not changed. The Worker name is `binder-auth-api`, the database is `binder-auth`, and the catalog publish writes the 153 skills and 27 agents of catalog v7 to KV. The site-router Worker still uses R2; its migration is a later step.
- The Team API app version header is now `BINDER-App-Version`. Error and
  status text that named OpenBot now names BINDER. A BINDER install is a new
  application: it does not read an OpenBot install as an update, and its
  Electron user data directory is the BINDER directory, not the OpenBot one.
- The Linux AppArmor profile is now `binder` and matches `BINDER*.AppImage`
  artifacts. The hosted install directory stays `/opt/OpenBot`.
- The article before the product name is now "a BINDER" in English text.
- Filled buttons now use the BINDER logo blue (`#0c78f2`, sampled from the wordmark logo) with white text, in both themes: the default button, the toast action button, and the active sliding-tab pill (whose selected label is now white). The hover fill is the darker `#0b6ad5`. Outline, secondary, ghost, link, and destructive buttons keep their colours.
- User-visible OpenBot names now read BINDER: the profile share file is `binder-activity.png` in every locale, the WhatsApp welcome text names BINDER in Japanese, Korean and Turkish, and database error and log messages name the BINDER database. The shared folder and vault are now named "Shared with BINDER" in every locale and in the Bitwarden, 1Password and Proton Pass code: a folder or vault still named "Shared with OpenBot" is no longer found, so its logins must move into a folder or vault named "Shared with BINDER".

- The BINDER mark is now a vector drawing, traced from the logo PNG with potrace: the app logo, the /brand files, the share cards and the landing network hub all draw the same blue mark, and the name next to it is set in Montserrat ExtraBold. The logo keeps its blink, look-around, surprised, tap and party motions, and the mark follows the pointer as before. The /brand page now labels the brand color Blue, and every article image and marketplace card draws again in the new colors.
- The BINDER wordmark is now set in Montserrat Bold instead of ExtraBold: the name is 1 px wider than the logo PNG (1,293 px vs 1,292 px) instead of 28 px wider, the "i" dot sits exactly as high as in the PNG, and the stems match the PNG at 59-62 px. The lockup is 11 units narrower (814 instead of 825).

- The dev and preview logo colors are darker now: dev is #8A6D00 and preview is #2E7D32. The old colors were too light for a thin outline on a light surface (1.86:1 and 2.06:1 against white). The new colors pass 3:1 against white, #1a1a1a, and black.

- The /brand logo files are named `binder-*` now (`binder-icon-*`, `binder-logo-*`, `binder-brand.zip`) instead of `openbot-*`. An old `openbot-*` address redirects to the new name, so a saved link keeps working.

- The Team API E2E script, the password-manager preview mocks, the connector Storybook fixtures, the Bitwarden browser smoke fixture, and the 1Password architecture note now use the renamed vault name "Shared with BINDER" as well, so the E2E check for the Proton Pass vault names passes against the renamed connector.

### Removed

- The Marketplace "no match" state no longer shows the fishing plush: the empty view now shows only the text and the action buttons. The fishing video (`fishing.webm`) and still image (`fishing-still.webp`) are deleted, and the two Storybook stories that used the clip as sample media no longer show it.

### Fixed

- The Dock icon no longer reverts to a plain tile after launch when a logo color is chosen. The app applies the chosen color at startup from `build/logo-colors/`, but those files still showed the old artwork — flat tiles with no mark — because the generator that made them could not run: its recolor axis had zero length (the eye color and the lavender body color were the same). The eighteen files are now drawn from the new BINDER mark on a flat tile in each color, and the generator reads the mark from the release icon, so a rerun produces the same files. The white choice still shows a plain tile, because a white mark on a white tile has no contrast.

- ffmpeg and Remotion no longer appear under "Your apps" in the Marketplace sidebar. They are tools that BINDER installs on this computer, not third-party accounts to connect, and they already appear in the main Apps list under Video, so the sidebar showed them twice. They stay installed and functional, and their pages still open from the main list.

- ffmpeg and Remotion no longer appear under "Your apps" when their servers were installed by the local-tool installer. The installer saves each server by absolute wrapper path with the tool flags, so the sidebar claim never matched the catalog entry and the servers showed as custom rows. The claim now accepts a row that runs the catalog's single bare wrapper file, so the installed servers are claimed and their custom rows are gone. They stay in the main Apps list under Video, and other custom servers still show in the sidebar.

- The model on a division Head card no longer repeats its provider. Canonical model ids already carry the provider (`opencode/beam-free`), so the head proposal card showed `opencode/opencode/beam-free` and the diagram and detail cards showed the provider name next to the full prefixed id. All three now show the model once: the proposal card shows the canonical id, and the diagram and detail cards show the provider name with the bare model id.

- Startup on macOS can no longer hang on the Keychain. Every new ad-hoc build has a new code signature, and the "Electron Safe Storage" Keychain item does not list it, so a `safeStorage` call at startup showed a Keychain prompt whose window never appeared when the app was launched in the background, and the main thread blocked forever. The secret storage now answers whether the Keychain can be reached from a probe: the same binary in a child process, killed after 5 seconds, with a per-binary marker that remembers an unreachable Keychain. When the Keychain cannot be reached, new secrets use the app's own 0600 key file (AES-256-GCM, as before when the Keychain refuses) and stored Keychain secrets read as unreadable instead of hanging, so the user saves the key again once; when the Keychain can be reached, secrets still use it exactly as before. No secret is ever stored in plaintext.

- Removing a saved API key now works when the provider CLI is not
  downloaded yet. Before, the removal failed with "not downloaded" and the
  key stayed saved, because the credential change restarted the provider
  after the removal. A provider with no CLI has no process to restart, so
  its row now reads "not installed" and the removal stands. Any other
  restart failure still fails the removal.

- After a reload, a saved custom endpoint no longer reads as gone in the model picker. The endpoint was always saved and its models were always listed, but the picker opens on the OpenCode tab, where the endpoint's models live on the Custom tab, and the pointer that says so only appeared when the tab was empty — which the OpenCode tab never is. A tab that holds endpoint models now shows the same pointer at the top of its model list, with a button that switches to the Custom tab.

- Connecting Remotion no longer fails at the runtime check: the installer probed the CLI with `--version`, which @remotion/cli 4.0.547 does not recognize — it prints its help and exits 1 — so the installer found no runtime and stopped before the browser check, and no Remotion MCP server was written. The probe now runs the `versions` subcommand, which exits 0, so the install continues through the browser check and writes the MCP server.

- Contracting a CEO now installs the CEO skill pack on the CEO agent automatically. The pack holds 106 catalog skills (31 from catalog v7 and 75 from catalog v8) and installs in the background after the contract succeeds, so a failed skill never fails the contract. A skill that is already installed at the newest version is skipped, so contracting the same CEO again installs nothing twice. The same install runs when a joined server contracts a CEO over the Team API. An agent now holds at most 128 skills (`INPUT_LIMITS.agentSkills`), so the 106-skill pack installs in full.
- A CEO contracted before this release now gets the CEO skill pack at startup: when the app starts, it installs the pack skills the active CEO still misses, by agent id, so a renamed CEO still syncs and a CEO with the full pack installs nothing twice. A company with no CEO installs nothing, and a failed sync never fails the start.
- A child host no longer fails its own compatibility answer on protocol 9. The host advertised 257 capabilities, one over the protocol 9 limit of 256, so its answer failed validation and creating a local server returned 500. The `agent-activity` capability is now implied by protocol 9 instead of listed: every protocol 9 peer already has it, so hosts stop sending it and clients still see it. A host that filters only two capabilities — a Linux desktop, a server-mode host, or a hosted server — still answered 257 after that, so `agent-profile-generation` is now implied by protocol 9 too, for the same reason: every protocol 9 peer already has it, and the host gates its routes on what the client sends. The host answer is now at most 256 capabilities on every host, and the client still sends its own list unchanged.
- Creating a local server no longer fails after the implied capabilities landed. The compatibility answer was decoded twice — once by the protocol codec, which restores the two implied capabilities, and once by the caller — and the second decode rejected the restored list as over the 256 limit. Decoding a protocol 9 compatibility answer is now idempotent: the implied capabilities are set aside before the limit is checked and restored after, so the same answer decodes to the same view however many times it is read. A host that lists both implied capabilities on the wire still reads as 258 in memory, which the wire form strips back out before anything is sent.
- The skill catalog now holds 751 skills instead of 830. The 79 removed skills failed the direct-read verification: 29 had fatal defects, 62 had cosmetic defects, and 5 scored below 3. The 17 removed skills that belong to the CEO pack stay installed because the pack must stay complete at 106 skills: their missing references were inlined from the repository where the content existed, and two keep a documented gap where the upstream content does not exist in the repository. The remaining 751 skills were read directly and polished where the text was defective: 257 skills changed, 626 changes in total, and the shipped bundle was regenerated from the polished text. The bundle and CEO pack checks pass: the bundle lists 751 skills, and the pack installs 106 skills with no network.
- The CRM Studio plugin page now has a Launch CRM Studio button once the plugin is connected. It opens the Studio web UI in the system browser.
- A local server child now uses the same Keychain mode as the desktop app that starts it. A test app that starts with `--use-mock-keychain` and `--password-store=basic` now passes both switches to the child, so creating the first company no longer shows a macOS Keychain prompt from the child. A packaged app never starts with these switches, so production still uses the real Keychain.
