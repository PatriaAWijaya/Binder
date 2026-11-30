---
name: "pm-skills"
description: "Router for project-management skills: sprints, portfolio health, Jira, Confluence, stakeholder comms, plus a delivery loop. Use whenever a delivery request is unclear about which PM skill fits, or the user asks to run a delivery loop or pull Jira data into one."
context: fork
license: MIT
metadata:
  version: 2.11.1
  author: Alireza Rezvani
  tags: [project-management, orchestrator, jira, confluence, atlassian, scrum, agile, flow-metrics, agent-harness]
  compatible_tools: [claude-code, codex-cli, cursor, antigravity, opencode, gemini-cli]
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `references/agentic_delivery_governance.md`
- `references/flow_forecasting_canon.md`
- `references/pm_loop_playbook.md`
- `assets/expected_flow_metrics.json`
- `assets/sample_jira_snapshot.json`
- `scripts/delivery_loop_gate.py`
- `scripts/jira_snapshot_bridge.py`
- `scripts/pm_goal_router.py`

Save the scripts together in one folder before running them.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.

- None. Every file in the upstream skill directory other than SKILL.md is inlined above.


# Project Management — Domain Orchestrator & Delivery Loop

This orchestrator does two jobs. **Routing:** fork context, classify a PM inquiry with
the `scripts/pm_goal_router.py` section below, run exactly one of the 8 sub-skills, return a digest.
**Looping:** turn a delivery goal into a bounded agentic loop — pull live Jira data via the
bundled Atlassian MCP, bridge it into the domain's deterministic analytics tools, verify
every step with machine-run gates, and refuse to close until everything is verified or a
human waives it. The bundled `.mcp.json` wires the Atlassian Remote MCP
(`https://mcp.atlassian.com/v1/sse`, OAuth handled by Claude Code).

## When to invoke

| Symptom | Sub-skill |
|---|---|
| "Project/portfolio health, risk EMV, capacity" | `senior-pm` |
| "Sprint velocity, retro follow-through, ceremony health, when-will-it-be-done" | `scrum-master` |
| "JQL, Jira workflows, boards, automation" | `jira-expert` |
| "Confluence spaces, page trees, content audits" | `confluence-expert` |
| "Users, groups, permissions, SSO" | `atlassian-admin` |
| "Reusable Jira/Confluence templates" | `atlassian-templates` |
| "Meeting transcripts, talk time, action items" | `meeting-analyzer` |
| "Status updates, 3P updates, stakeholder comms" | `team-communications` |

## Routing logic (deterministic)

Run the router — do not eyeball the table when a script can decide:

```bash
python3 the `scripts/pm_goal_router.py` section below --text "<the goal>" --output json
```

Exit 0 → `route_to` names the sub-skill: load its SKILL.md and follow its workflow.
Exit 2 → ask ONE clarifying question naming the listed candidates, with a recommended
answer. Exit 3 → no signal: ask the user to restate the goal with the deliverable named.
Never guess silently; never silently chain a second sub-skill — digest first, confirm, then
chain.

## The delivery loop (agentic)

For goals (not questions) — "get sprint 14 to a verified close", "produce a portfolio
health report from live Jira", "make our flow metrics visible weekly" — run the
loop-library contract (Observe → Choose → Act → Verify → Record → Repeat-or-stop):

1. **Observe** — pull fresh state: `mcp__atlassian__searchJiraIssuesUsingJql` (get
   `cloudId` via `getAccessibleAtlassianResources` first), save the result JSON, then
   bridge it:
   ```bash
   python3 the `scripts/jira_snapshot_bridge.py` section below --input snapshot.json --to flow            # WIP, throughput, cycle time p50/85/95, work-item age, SLE, aging alerts
   python3 the `scripts/jira_snapshot_bridge.py` section below --input snapshot.json --to sprint > s.json # scrum-master schema
   python3 ../scrum-master/scripts/velocity_analyzer.py s.json                        # velocity + volatility + forecast
   ```
   Add `--forecast N` for a seeded Monte Carlo "when will N items be done" answer
   (refuses on < 10 completed items — thin history forecasts are lies).
2. **Choose** — route the next task with the `scripts/pm_goal_router.py` section below; one task at a time.
3. **Act** — execute with the routed sub-skill's own tools per its SKILL.md.
4. **Verify** — gate the plan and every close with:
   ```bash
   python3 the `scripts/delivery_loop_gate.py` section below --plan plan.json --mode plan    # exit 2 = blocked
   python3 the `scripts/delivery_loop_gate.py` section below --plan plan.json --mode close   # exit 4 = close refused
   ```
   Plus each sub-skill's own gates (scrum-master's ≥ 3-sprints rule, atlassian-admin's
   VERIFY steps). Never adjudicate your own verification.
5. **Record / Repeat-or-stop** — for multi-task goals, run the state through the repo-wide
   harness (it enforces attempt caps, iteration budgets, and evidence logging):
   ```bash
   python3 engineering/agent-harness/skills/agent-harness/scripts/goal_compiler.py \
     --goal "<goal>" --manifest engineering/agent-harness/skills/agent-harness/assets/harnesses/project-management.json \
     --out .agent-harness/plan.json
   python3 engineering/agent-harness/skills/agent-harness/scripts/loop_controller.py init|next|record|verify|close ...
   ```
   Terminal states: success, clean no-op, blocked, approval-required, exhausted,
   stagnated. An exhausted budget is an escalation — never a success report.

## Hard rules (agentic delegation governance)

1. **Agents are contributors, never owners** (Linear model): every loop task carries a
   named human owner; agent-executed tasks also carry a named human reviewer.
   the `scripts/delivery_loop_gate.py` section below enforces this (G1/G2).
2. **Acceptance must be machine-checkable** — a command, or a criterion with a threshold.
   "Looks good" is not a gate (G3).
3. **Every Jira/Confluence write is auditable and reversible-first** (Rovo discipline):
   never `transitionJiraIssue` to Done without verify evidence; destructive/irreversible
   actions (deletes, permission changes, org-wide admin) are approval-required terminal
   states, not loop steps.
4. **Never modify a gate you are judged by** — same locked-evaluator invariant as
   autoresearch-agent.
5. **Forecasts are ranges with confidence, never dates** — Monte Carlo percentiles
   (p50/p70/p85/p95), per Vacanti. Single-date promises are the anti-pattern.
6. **Max 3 attempts per task, 12 loop iterations per goal** — then escalate to the named
   human with the evidence log.

## Forcing-question library (grill-with-docs pattern)

One per turn, recommended answer, canon citation. Never run a sub-skill or start a loop
until the lane-defining decision is locked:

- **SPRINT lane**: "Do you want to *measure* flow (cycle time, WIP, throughput, age) or
  *forecast* delivery? Recommended: measure first — a forecast off unmeasured flow is
  noise. Canon: Kanban Guide (May 2025) four mandatory flow measures; Vacanti,
  *Actionable Agile Metrics*."
- **HEALTH lane**: "Is your project status self-reported RAG or derived from signals?
  Recommended: derive it (schedule variance, aging WIP, scope churn) and diff against the
  self-report — that diff finds watermelon projects. Canon: Kanban Guide 2025;
  DORA 2025 (AI amplifies, doesn't fix, weak signals)."
- **JIRA lane**: "Is this configuration change deployable to a test project first?
  Recommended: always stage in a test project; jira-expert's workflow validator must exit
  0 before production. Canon: jira-expert validation workflow."
- **ADMIN lane**: "Is this action reversible, and who approves it? Recommended: name the
  approver before touching permissions — admin actions are approval-required terminal
  states in any loop. Canon: atlassian-admin VERIFY discipline; loop-library stop states."
- **LOOP intake**: "What single observable outcome means DONE, and which command proves
  it? Recommended: a named artifact + a command that exits 0 against it. Canon:
  agent-harness verifier's law; Anthropic, *Building Effective Agents* (evaluator needs
  clear criteria)."
- **MEETINGS/COMMS lanes**: "Could this meeting be an async written update? Recommended:
  status-broadcast meetings convert to async 3P updates; decision meetings keep sync.
  Canon: GitLab async-first handbook."

## Assumptions

1. The user has (or is preparing analysis for someone with) delivery authority.
2. Jira/Confluence access goes through the bundled MCP; capabilities NOT in
   `project-management/references/atlassian-mcp-tools.md` (project/sprint/board/space
   creation, admin config) are done in the web UI — never invent tool names.
3. Inputs may be partial — every tool ships `--sample` so the shape is visible first.

## Non-goals

- Not a replacement for the sub-skills — the orchestrator routes and loops; the
  sub-skills do the work.
- Not the generic loop engine — that is `engineering/agent-harness`; this orchestrator is
  the PM-domain adapter (data bridge + governance gate + lane router).
- Does not decide *what* to build — that's `product-team`.

## Output artifacts

| Mode | Artifact |
|---|---|
| Route | Sub-skill's own artifact + ≤ 200-word digest with one canon-cited challenge |
| Flow report | `flow_metrics.json` (bridge output) with SLE conformance + aging alerts |
| Delivery loop | `.agent-harness/plan.json` + `state.json` + gate verdicts + close handoff |

## Anti-patterns (do not)

- ❌ Run all 8 sub-skills "to be thorough" — route to one, digest, chain on confirmation
- ❌ Report sprint health or forecasts from hand-typed numbers when a Jira snapshot is one
  MCP call away — bridge real data
- ❌ Close a loop with unverified tasks, or report an exhausted budget as success
- ❌ Let an agent be the assignee of record — humans own, agents contribute
- ❌ Auto-transition Jira issues or touch permissions inside a loop without the named
  approver

## References

- the `references/flow_forecasting_canon.md` section below — Kanban
  Guide 2025, Vacanti Monte Carlo, DORA 2025, EBM, SPACE
- the `references/agentic_delivery_governance.md` section below —
  Linear/Rovo delegation models, Anthropic agent patterns, audit discipline
- the `references/pm_loop_playbook.md` section below — the five reusable PM
  loops (sprint, health, retro-action, RAID-hygiene, comms) mapped to the loop contract
- Canonical MCP tool list: `project-management/references/atlassian-mcp-tools.md`
- Loop engine: `engineering/agent-harness` · Loop vocabulary: `loop-library`

## references/agentic_delivery_governance.md (inlined)

# Agentic Delivery Governance

The accountability layer behind `delivery_loop_gate.py`. When agents execute delivery
work, the failure mode is not bad output — it is **unowned output**: work no human is
accountable for, verified by nobody, closed by the optimism of the thing that did it.
The 2025–2026 vendors converged on the same governance shape; this file encodes it.

## The delegation model (why G1/G2 exist)

- **Linear's shipped design**: issues can be delegated to agents, but the **human stays
  primary assignee; the agent is a contributor**. Delegation transfers execution, never
  accountability. → Gate G1: every task names a human owner.
- **Atlassian Rovo (GA 2026)**: agents are assignable and @mentionable inside Jira, but
  "every action remains logged and auditable", and multi-step plans pause for human
  oversight at decision points. → Gate G2: agent-executed tasks name a human reviewer;
  hard rule: no un-reviewed `transitionJiraIssue` to Done, no permission changes inside a
  loop.

## Verification discipline (why G3/G4 exist)

- **Machine-checkable definition of done**: the reliable loop shape is plan → act →
  verify with a deterministic verifier → reflect. A criterion without a command or a
  threshold ("looks good", "improved") cannot gate anything. → G3: acceptance = a `cmd`,
  or a criterion containing a measurable number.
- **Never trust self-report**: the agent that did the work does not adjudicate the work.
  Evidence precedes status: `done` without recorded evidence is rejected (G4) — the same
  invariant as agent-harness's "a verify pass without --evidence is exit 6" and
  autoresearch-agent's locked evaluator ("never modify the gate you are judged by").

## Terminal-state honesty (why G5/G6 exist)

From the loop-library contract: loops end in a **named terminal state** — success, clean
no-op, blocked, approval-required, exhausted, stagnated. Two corollaries the gate
enforces:

- Close is refused while any task is neither done nor waived (G5); waivers are human
  decisions with recorded rationale.
- An exhausted budget (attempts or iterations) is an **escalation**, never a success
  report (G6). Budgets are first-class: max attempts per task, max loop iterations, and
  the stop fires mechanically, not when the agent feels finished.

## Design principles for PM loops

1. **Workflows before agents** (Anthropic): most PM automation is a routed workflow
   (classify → run tool → report). Reach for the autonomous loop only when the task needs
   fresh feedback each cycle — flow snapshots, retro follow-through, RAID hygiene.
2. **Evaluator-optimizer needs clear criteria**: the generator/critic loop pays off
   exactly when acceptance is machine-checkable — which is why the gate forces G3 before
   any loop starts.
3. **Context from structured interfaces, not prompt-stuffing**: the agent's Jira context
   comes through the MCP (Teamwork-Graph-style structured access), snapshotted to a file
   the loop can re-read — every iteration is executable by a fresh session.
4. **Agent-readiness is a data-hygiene property**: agents amplify the Jira they are given
   (DORA 2025's amplifier finding). Field completeness, acceptance criteria in
   descriptions, and honest statuses are prerequisites, not nice-to-haves.

## Sources

1. Linear, "Agents in Linear" / Linear for Agents — https://linear.app/agents and
   https://linear.app/docs/agents-in-linear
2. Atlassian Rovo — https://www.atlassian.com/software/rovo and Rovo agents docs
   https://support.atlassian.com/rovo/docs/agents/
3. Anthropic, "Building Effective Agents" (orchestrator-workers, evaluator-optimizer,
   simplicity-first) — https://www.anthropic.com/research/building-effective-agents
4. Forward Future, Loop Library (terminal-state taxonomy; "never report an error or
   exhausted budget as success") — vendored at `loop-library/SKILL.md`
5. DORA, *State of DevOps 2025* (AI as amplifier) — https://dora.dev/dora-report-2025/
6. This repo: `engineering/agent-harness` references/verification_discipline.md
   (reward-hacking failure mode; locked evaluators)
7. SiliconANGLE, "Atlassian opens Teamwork Graph, pushes Rovo agentic execution"
   (Team '26 coverage) — https://siliconangle.com/2026/05/06/

## references/flow_forecasting_canon.md (inlined)

# Flow Metrics & Probabilistic Forecasting Canon

The measurement layer behind `jira_snapshot_bridge.py --to flow`. The 2024–2026 delivery
canon moved from velocity/story-point folklore to **flow measurement + probabilistic
forecasting + outcome measures**. This file anchors every number the bridge emits.

## The four mandatory flow measures (Kanban Guide, May 2025)

The Kanban Guide mandates exactly four measures — teams that track anything must track
these:

| Measure | Definition | Bridge field |
|---|---|---|
| **WIP** | Work items started but not finished | `counts.wip` |
| **Throughput** | Items finished per unit of time | `throughput.done_per_week` |
| **Cycle time** | Elapsed time started → finished | `cycle_time_days.p50/p85/p95` |
| **Work item age** | Elapsed time for *unfinished* started items | `work_item_age` |

Plus a **Service Level Expectation (SLE)**: "we finish items of this type within N days,
X% of the time." The bridge defaults the SLE to the p85 cycle time and reports
conformance. **Work item age is the leading indicator** — an in-progress item older than
the p85 SLE is the earliest visible slip signal (`aging_wip_alerts`); cycle time only
tells you after the fact.

Caveat the bridge prints itself: Jira exports rarely carry an in-progress timestamp, so
cycle time is approximated created→resolved. When your workflow logs a real start
transition, prefer it.

## Percentiles, not averages

Cycle-time distributions are right-skewed; the mean lies. Report p50/p85/p95
(Vacanti). Commit externally at p85, plan internally at p50, treat p95 as the tail-risk
budget.

## Monte Carlo forecasting (replaces story-point velocity)

"When will it be done?" is answered by sampling historical throughput, not by dividing
backlog points by velocity: sample the weekly-throughput history 10k times, read the
p50/p70/p85/p95 week counts (`--forecast N`). Rules the bridge enforces:

- **Refuses on < 10 completed items across < 4 distinct weeks** — thin history produces
  confident nonsense.
- **Seeded RNG** — same data in, same forecast out (audit-reproducible).
- **Ranges with confidence, never a date** — a single-date promise is the anti-pattern.

## Outcome measures above flow

Flow says whether delivery is smooth, not whether it is *valuable*:

- **DORA 2025**: replaced low/high/elite clusters with seven team archetypes over eight
  measures; core 2025 finding — AI *amplifies* an org's existing strengths and
  dysfunctions (individual output up, org delivery flat without enabling capabilities).
- **EBM (Scrum.org)**: four Key Value Areas — Current Value, Unrealized Value,
  Time-to-Market, Ability to Innovate. Most orgs measure only T2M; empty CV/UV areas mean
  you are measuring motion, not value.
- **SPACE**: any metrics portfolio must span ≥ 3 of Satisfaction/Performance/Activity/
  Communication/Efficiency — activity-only portfolios (PR counts) are the documented
  anti-pattern.
- **Derived health beats self-reported RAG**: diff derived signals (aging WIP, scope
  churn, schedule variance) against the self-reported status to find "watermelon"
  projects (green outside, red inside) — the pattern behind senior-pm's dashboard.

## Sources

1. The Kanban Guide (May 2025) — https://kanbanguides.org/the-kanban-guide/
2. Daniel Vacanti, *Actionable Agile Metrics for Predictability* and *When Will It Be
   Done?* (ActionableAgile Press)
3. Scrum.org, "4 Key Flow Metrics and How to Use Them" —
   https://www.scrum.org/resources/blog/4-key-flow-metrics-and-how-use-them-scrums-events
4. Scrum.org, "Monte Carlo Forecasting in Scrum" —
   https://www.scrum.org/resources/blog/monte-carlo-forecasting-scrum
5. DORA, *Accelerate State of DevOps Report 2025* — https://dora.dev/dora-report-2025/
6. Scrum.org, *The Evidence-Based Management Guide* —
   https://www.scrum.org/resources/evidence-based-management
7. Forsgren, Storey et al., "The SPACE of Developer Productivity", ACM Queue —
   https://queue.acm.org/detail.cfm?id=3454124

## references/pm_loop_playbook.md (inlined)

# The PM Loop Playbook — five reusable delivery loops

Concrete instantiations of the loop contract (Observe → Choose → Act → Verify → Record →
Repeat-or-stop) for day-to-day PM work. Each loop names its trigger, its machine gate,
and its terminal states — a loop without a named stop is just an unbounded retry.

## Loop 1 — Sprint flow loop (weekly)

- **Observe**: `searchJiraIssuesUsingJql` → save snapshot →
  `jira_snapshot_bridge.py --to flow`.
- **Choose**: highest-leverage signal first — aging-WIP alerts beat cycle-time trends
  (age is the leading indicator; cycle time is a lagging one).
- **Act**: unblock/swarm/split the flagged item with the team; scrum-master skill for
  ceremony-level fixes.
- **Verify**: next week's bridge run — the flagged item left `aging_wip_alerts`, SLE
  conformance did not drop.
- **Stop states**: success (no alerts 2 weeks running) · stagnated (same item flagged 3
  weeks → escalate to the delivery lead by name) · approval-required (fix needs scope
  change).

## Loop 2 — Health-report loop (per reporting period)

- **Observe**: bridge `--to sprint` → `velocity_analyzer.py` +
  `sprint_health_scorer.py`; senior-pm's `project_health_dashboard.py` for the portfolio.
- **Choose**: diff derived health against the self-reported RAG — investigate the largest
  divergence first (watermelon detection).
- **Act**: senior-pm workflows (risk register, capacity rebalance).
- **Verify**: divergence shrinks next period; every red flag has a named owner + dated
  action.
- **Stop states**: success · blocked (data quality too poor to derive — fix Jira hygiene
  first, see agent-readiness note in agentic_delivery_governance.md).

## Loop 3 — Retro action loop (per sprint)

The retro is not the loop — the **action-item completion rate** is. Scrum-master's
retrospective_analyzer computes it (fixture: 46.7%).

- **Observe**: `retrospective_analyzer.py` on the retro log.
- **Choose**: oldest open action item with a named owner.
- **Act**: drive it to done or explicitly kill it (a cancelled action with a reason beats
  a zombie).
- **Verify**: completion rate trend up across 3 sprints.
- **Stop states**: success (≥ 70% completion) · stagnated (rate flat 3 sprints → the retro
  format is the problem; change the ritual, per Klein's pre-mortem alternative).

## Loop 4 — RAID hygiene loop (biweekly)

- **Observe**: risk register / RAID log staleness — entries missing owner, next-review
  date, or mitigation; issues open > 30 days.
- **Choose**: stalest critical-severity entry.
- **Act**: senior-pm's `risk_matrix_analyzer.py` re-score; pre-mortem session for new
  workstreams (prospective hindsight measurably improves risk identification — Klein).
- **Verify**: zero critical entries without owner+mitigation; staleness p85 < review
  cadence.
- **Stop states**: success · clean no-op (nothing stale — record and exit; do not invent
  work).

## Loop 5 — Comms cadence loop (weekly)

- **Observe**: which status-broadcast meetings ran this week; which stakeholder updates
  shipped.
- **Choose**: convert the largest status-broadcast meeting to an async 3P update
  (GitLab's handbook-first model: written 3-question standups take 3–5 min vs 15–30 sync;
  GitLab reports ~37% meeting-hour reduction).
- **Act**: team-communications skill (3P format); meeting-analyzer on the transcripts of
  the meetings that remain.
- **Verify**: sync:async ratio trending down; no stakeholder escalation citing "I didn't
  know".
- **Stop states**: success · approval-required (a stakeholder insists on sync — their
  call, record it).

## Rules that hold across all five

1. One bounded, reversible change per iteration (autoresearch's "ONE change" rule).
2. Fresh state before every consequential action — re-pull the snapshot, don't act on
   last week's.
3. Separate the optimizing signal from the acceptance gate — if you optimize SLE
   conformance, verify with throughput + age too (anti-overfit, loop-library).
4. Every escalation names a human and attaches the evidence log.

## Sources

1. Forward Future, Loop Library — the Observe→…→Repeat-or-stop contract and terminal-state
   taxonomy (vendored at `loop-library/SKILL.md`)
2. The Kanban Guide (May 2025) — https://kanbanguides.org/the-kanban-guide/
3. Gary Klein, "Performing a Project Premortem", HBR 2007 —
   https://hbr.org/2007/09/performing-a-project-premortem
4. GitLab Handbook, asynchronous work —
   https://handbook.gitlab.com/handbook/company/culture/all-remote/asynchronous/
5. Sumeet Moghe, *The Async-First Playbook* (2023)
6. This repo: `engineering/autoresearch-agent` (one-change-per-iteration, locked
   evaluator), `engineering/agent-harness` (state machine, budgets)

## assets/expected_flow_metrics.json (inlined)

```json
{
  "mode": "flow",
  "as_of": "2026-06-10",
  "counts": {
    "total": 14,
    "done": 11,
    "wip": 2
  },
  "cycle_time_days": {
    "p50": 9,
    "p85": 14,
    "p95": 16,
    "basis": "created\u2192resolved (approximation; Jira exports rarely carry an in-progress timestamp)"
  },
  "throughput": {
    "done_per_week": 2.08,
    "weeks_observed": 5.3
  },
  "sle": {
    "days": 14,
    "conformance_pct": 90.9
  },
  "work_item_age": [
    {
      "key": "PHX-112",
      "summary": "Realtime presence indicators",
      "age_days": 15
    },
    {
      "key": "PHX-113",
      "summary": "Usage analytics dashboard",
      "age_days": 2
    }
  ],
  "aging_wip_alerts": [
    {
      "key": "PHX-112",
      "summary": "Realtime presence indicators",
      "age_days": 15
    }
  ],
  "warnings": [],
  "forecast": {
    "items": 20,
    "method": "Monte Carlo over historical weekly throughput (10k trials, seeded)",
    "weeks": {
      "p50": 9,
      "p70": 10,
      "p85": 10,
      "p95": 10
    }
  }
}
```

## assets/sample_jira_snapshot.json (inlined)

```json
{
  "_comment": "Saved output shape of mcp__atlassian__searchJiraIssuesUsingJql — feed to scripts/jira_snapshot_bridge.py. Expected flow output pinned in expected_flow_metrics.json.",
  "issues": [
    {"key": "PHX-101", "fields": {"summary": "User authentication service", "status": {"name": "Done"}, "created": "2026-05-04T09:00:00.000+0000", "resolutiondate": "2026-05-08T16:00:00.000+0000", "customfield_10016": 5, "sprint": {"name": "Sprint 11"}, "assignee": {"displayName": "A. Rivera"}, "priority": {"name": "High"}}},
    {"key": "PHX-102", "fields": {"summary": "Dashboard layout", "status": {"name": "Done"}, "created": "2026-05-04T09:00:00.000+0000", "resolutiondate": "2026-05-12T11:00:00.000+0000", "customfield_10016": 3, "sprint": {"name": "Sprint 11"}, "assignee": {"displayName": "B. Okafor"}, "priority": {"name": "Medium"}}},
    {"key": "PHX-103", "fields": {"summary": "Password reset flow", "status": {"name": "Done"}, "created": "2026-05-05T09:00:00.000+0000", "resolutiondate": "2026-05-13T15:00:00.000+0000", "customfield_10016": 2, "sprint": {"name": "Sprint 11"}, "assignee": {"displayName": "A. Rivera"}, "priority": {"name": "Medium"}}},
    {"key": "PHX-104", "fields": {"summary": "Billing webhooks", "status": {"name": "Done"}, "created": "2026-05-11T09:00:00.000+0000", "resolutiondate": "2026-05-20T10:00:00.000+0000", "customfield_10016": 8, "sprint": {"name": "Sprint 12"}, "assignee": {"displayName": "C. Duarte"}, "priority": {"name": "High"}}},
    {"key": "PHX-105", "fields": {"summary": "Email notifications", "status": {"name": "Done"}, "created": "2026-05-12T09:00:00.000+0000", "resolutiondate": "2026-05-19T17:00:00.000+0000", "customfield_10016": 3, "sprint": {"name": "Sprint 12"}, "assignee": {"displayName": "B. Okafor"}, "priority": {"name": "Medium"}}},
    {"key": "PHX-106", "fields": {"summary": "Audit log export", "status": {"name": "Done"}, "created": "2026-05-13T09:00:00.000+0000", "resolutiondate": "2026-05-22T12:00:00.000+0000", "customfield_10016": 5, "sprint": {"name": "Sprint 12"}, "assignee": {"displayName": "D. Weiss"}, "priority": {"name": "Low"}}},
    {"key": "PHX-107", "fields": {"summary": "Mobile responsive nav", "status": {"name": "Done"}, "created": "2026-05-18T09:00:00.000+0000", "resolutiondate": "2026-05-27T09:30:00.000+0000", "customfield_10016": 5, "sprint": {"name": "Sprint 13"}, "assignee": {"displayName": "A. Rivera"}, "priority": {"name": "High"}}},
    {"key": "PHX-108", "fields": {"summary": "Rate limiting middleware", "status": {"name": "Done"}, "created": "2026-05-19T09:00:00.000+0000", "resolutiondate": "2026-05-29T14:00:00.000+0000", "customfield_10016": 3, "sprint": {"name": "Sprint 13"}, "assignee": {"displayName": "C. Duarte"}, "priority": {"name": "Medium"}}},
    {"key": "PHX-109", "fields": {"summary": "Data export CSV", "status": {"name": "Done"}, "created": "2026-05-20T09:00:00.000+0000", "resolutiondate": "2026-06-03T16:00:00.000+0000", "customfield_10016": 2, "sprint": {"name": "Sprint 13"}, "assignee": {"displayName": "D. Weiss"}, "priority": {"name": "Low"}}},
    {"key": "PHX-110", "fields": {"summary": "SSO SAML integration", "status": {"name": "Done"}, "created": "2026-05-25T09:00:00.000+0000", "resolutiondate": "2026-06-10T10:00:00.000+0000", "customfield_10016": 8, "sprint": {"name": "Sprint 14"}, "assignee": {"displayName": "C. Duarte"}, "priority": {"name": "High"}}},
    {"key": "PHX-111", "fields": {"summary": "Search relevance tuning", "status": {"name": "Done"}, "created": "2026-06-01T09:00:00.000+0000", "resolutiondate": "2026-06-09T11:00:00.000+0000", "customfield_10016": 3, "sprint": {"name": "Sprint 14"}, "assignee": {"displayName": "B. Okafor"}, "priority": {"name": "Medium"}}},
    {"key": "PHX-112", "fields": {"summary": "Realtime presence indicators", "status": {"name": "In Progress"}, "created": "2026-05-26T09:00:00.000+0000", "customfield_10016": 8, "sprint": {"name": "Sprint 14"}, "assignee": {"displayName": "A. Rivera"}, "priority": {"name": "High"}}},
    {"key": "PHX-113", "fields": {"summary": "Usage analytics dashboard", "status": {"name": "In Progress"}, "created": "2026-06-08T09:00:00.000+0000", "customfield_10016": 5, "sprint": {"name": "Sprint 14"}, "assignee": {"displayName": "D. Weiss"}, "priority": {"name": "Medium"}}},
    {"key": "PHX-114", "fields": {"summary": "Legacy importer deprecation", "status": {"name": "To Do"}, "created": "2026-06-09T09:00:00.000+0000", "customfield_10016": 3, "sprint": {"name": "Sprint 14"}, "assignee": {"displayName": "B. Okafor"}, "priority": {"name": "Low"}}}
  ]
}
```

## scripts/delivery_loop_gate.py (inlined — save as delivery_loop_gate.py to run)

```python
#!/usr/bin/env python3
"""delivery_loop_gate.py — governance gate for agent-executed delivery loops.

Encodes the 2025–2026 agentic-delegation canon as a machine-checkable gate
(Linear's agents model: the human stays accountable for delegated work; Atlassian
Rovo: every agent action stays auditable; loop-library: exhausted budgets are never
reported as success). Run it on a delivery-loop plan before executing (--mode plan)
and again before closing (--mode close). Pairs with the repo-wide
engineering/agent-harness loop_controller.py, which enforces the run-time state
machine; this gate enforces the PM-specific accountability rules the controller
does not know about.

Plan JSON shape (see --sample):
  {"goal": str,
   "budgets": {"max_attempts_per_task": int, "max_loop_iterations": int},
   "iteration": int,
   "tasks": [{"id","title","owner","executor":"human|agent","reviewer",
              "acceptance": {"cmd": str} | {"criterion": str},
              "status":"todo|in_progress|done|blocked|waived",
              "evidence": str, "attempts": int, "waive_reason": str}]}

Rules enforced:
  G1 every task has a named human owner (agents are contributors, never owners)
  G2 agent-executed tasks name a human reviewer distinct from nobody
  G3 acceptance is machine-checkable: a cmd, or a criterion containing a measurable
     threshold (a digit) — "looks good" is not a gate
  G4 done requires non-empty evidence; waived requires a waive_reason
  G5 close is refused while any task is neither done nor waived
  G6 close is refused when budgets are exhausted with work remaining — that is an
     escalation, not a success
Exit codes: 0 pass · 2 plan violations · 3 unreadable input · 4 close refused.
Stdlib only, deterministic.
"""

import argparse
import json
import re
import sys

SAMPLE_PLAN = {
    "goal": "Get sprint 14 to a verified close with a health score >= 70",
    "budgets": {"max_attempts_per_task": 3, "max_loop_iterations": 12},
    "iteration": 4,
    "tasks": [
        {"id": "T1", "title": "Pull sprint snapshot via searchJiraIssuesUsingJql",
         "owner": "Sarah Chen", "executor": "agent", "reviewer": "Sarah Chen",
         "acceptance": {"cmd": "python3 scripts/jira_snapshot_bridge.py --input snapshot.json --to sprint"},
         "status": "done", "evidence": "sprint_data.json written, 4 sprints", "attempts": 1},
        {"id": "T2", "title": "Score sprint health",
         "owner": "Sarah Chen", "executor": "agent", "reviewer": "Mike Rodriguez",
         "acceptance": {"criterion": "sprint_health_scorer.py composite >= 70"},
         "status": "in_progress", "evidence": "", "attempts": 1},
    ],
}


def check_plan(plan):
    violations, warnings = [], []
    tasks = plan.get("tasks", [])
    if not tasks:
        violations.append({"rule": "G1", "task": "-", "problem": "plan has no tasks"})
    for t in tasks:
        tid = t.get("id", "?")
        if not str(t.get("owner", "")).strip():
            violations.append({"rule": "G1", "task": tid,
                               "problem": "no named human owner (Linear rule: agents are contributors, never owners)"})
        if t.get("executor") == "agent" and not str(t.get("reviewer", "")).strip():
            violations.append({"rule": "G2", "task": tid,
                               "problem": "agent-executed task has no named human reviewer"})
        acc = t.get("acceptance") or {}
        cmd = str(acc.get("cmd", "")).strip()
        criterion = str(acc.get("criterion", "")).strip()
        if not cmd and not (criterion and re.search(r"\d", criterion)):
            violations.append({"rule": "G3", "task": tid,
                               "problem": "acceptance is not machine-checkable "
                                          "(need a cmd, or a criterion with a measurable threshold)"})
        status = t.get("status", "todo")
        if status == "done" and not str(t.get("evidence", "")).strip():
            violations.append({"rule": "G4", "task": tid,
                               "problem": "done without evidence — never record a verify pass you did not observe"})
        if status == "waived" and not str(t.get("waive_reason", "")).strip():
            violations.append({"rule": "G4", "task": tid,
                               "problem": "waived without a waive_reason (waivers are human decisions with rationale)"})
        max_attempts = plan.get("budgets", {}).get("max_attempts_per_task")
        if max_attempts and t.get("attempts", 0) >= max_attempts and status not in ("done", "waived", "blocked"):
            warnings.append({"rule": "G6", "task": tid,
                             "note": f"attempts exhausted ({t.get('attempts')}/{max_attempts}) — escalate, do not retry"})
    return violations, warnings


def check_close(plan):
    refusals = []
    for t in plan.get("tasks", []):
        if t.get("status") not in ("done", "waived"):
            refusals.append({"rule": "G5", "task": t.get("id", "?"),
                             "problem": f"status is '{t.get('status', 'todo')}' — close refused while tasks are unverified and unwaived"})
    budgets = plan.get("budgets", {})
    max_iter = budgets.get("max_loop_iterations")
    if max_iter and plan.get("iteration", 0) > max_iter and refusals:
        refusals.append({"rule": "G6", "task": "-",
                         "problem": f"iteration {plan['iteration']} > cap {max_iter} with open tasks — "
                                    "this is an ESCALATION, never a success report"})
    return refusals


def main() -> int:
    ap = argparse.ArgumentParser(
        description="Accountability gate for agent-executed PM delivery loops.")
    ap.add_argument("--plan", help="Path to the loop plan JSON ('-' for stdin).")
    ap.add_argument("--mode", choices=["plan", "close"], default="plan")
    ap.add_argument("--output", choices=["json", "human"], default="json")
    ap.add_argument("--sample", action="store_true",
                    help="Print a valid sample plan and exit 0.")
    args = ap.parse_args()

    if args.sample:
        print(json.dumps(SAMPLE_PLAN, indent=2))
        return 0
    if not args.plan:
        ap.error("--plan is required (or use --sample to see the expected shape)")
    try:
        plan = json.load(sys.stdin if args.plan == "-" else open(args.plan, encoding="utf-8"))
    except (OSError, ValueError) as exc:
        print(f"ERROR: cannot read plan: {exc}", file=sys.stderr)
        return 3

    violations, warnings = check_plan(plan)
    result = {"mode": args.mode, "goal": plan.get("goal", ""),
              "violations": violations, "warnings": warnings}
    exit_code = 0
    if args.mode == "close":
        refusals = check_close(plan)
        result["close_refusals"] = refusals
        result["verdict"] = "CLOSE-REFUSED" if (refusals or violations) else "CLOSE-OK"
        exit_code = 4 if (refusals or violations) else 0
    else:
        result["verdict"] = "PLAN-BLOCKED" if violations else "PLAN-OK"
        exit_code = 2 if violations else 0

    if args.output == "json":
        print(json.dumps(result, indent=2))
    else:
        print(f"Verdict: {result['verdict']}")
        for v in violations + result.get("close_refusals", []):
            print(f"  [{v['rule']}] {v['task']}: {v['problem']}")
        for w in warnings:
            print(f"  (warn {w['rule']}) {w['task']}: {w['note']}")
    return exit_code


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/jira_snapshot_bridge.py (inlined — save as jira_snapshot_bridge.py to run)

```python
#!/usr/bin/env python3
"""jira_snapshot_bridge.py — turn a Jira MCP issue export into analyzable inputs.

Closes the domain's biggest wiring gap: `mcp__atlassian__searchJiraIssuesUsingJql`
returns issue JSON, but the domain's deterministic analytics tools
(scrum-master/velocity_analyzer.py, sprint_health_scorer.py) expect their own
sprint-record schema, and nothing computed flow metrics at all. This bridge accepts
a saved Jira search result (raw MCP shape with `issues[].fields`, or a flat list of
simplified issue dicts) and emits:

  --to flow    the four mandatory Kanban flow measures (Kanban Guide, May 2025):
               WIP, throughput, cycle time (p50/p85/p95), work-item age — plus SLE
               conformance and aging-WIP alerts, and an optional Monte Carlo
               "when will N items be done" forecast (Vacanti-style, seeded, refuses
               on < 10 completed items).
  --to sprint  scrum-master sprint-record JSON (pipe into velocity_analyzer.py /
               sprint_health_scorer.py). Refuses with exit 5 on < 3 sprints,
               mirroring velocity_analyzer's own minimum.

Cycle time here is created→resolved (Jira's export rarely carries an in-progress
timestamp); the output labels this approximation explicitly.

Exit codes: 0 ok · 2 unreadable/invalid input · 5 insufficient data for the
requested mode. Stdlib only; deterministic (as-of defaults to the newest timestamp
in the data, never the wall clock; the forecast RNG is seeded).
"""

import argparse
import json
import math
import random
import sys
from datetime import date, timedelta

DONE_STATUSES = {"done", "closed", "resolved", "released"}
NOT_STARTED_STATUSES = {"to do", "todo", "open", "backlog", "new", "created"}
POINT_FIELD_CANDIDATES = ["story_points", "storyPoints", "customfield_10016", "points"]

SAMPLE_SNAPSHOT = {
    "issues": [
        {"key": "PROJ-1", "fields": {"summary": "Login flow", "status": {"name": "Done"},
         "created": "2026-05-04T09:00:00.000+0000",
         "resolutiondate": "2026-05-08T16:00:00.000+0000",
         "customfield_10016": 5, "sprint": {"name": "Sprint 12"},
         "assignee": {"displayName": "A. Rivera"}}},
        {"key": "PROJ-2", "fields": {"summary": "Rate limiting", "status": {"name": "In Progress"},
         "created": "2026-05-18T09:00:00.000+0000", "customfield_10016": 3,
         "sprint": {"name": "Sprint 13"}, "assignee": {"displayName": "B. Okafor"}}},
    ]
}


def parse_date(value):
    if not value:
        return None
    text = str(value)[:10]
    try:
        return date.fromisoformat(text)
    except ValueError:
        return None


def name_of(value):
    if isinstance(value, dict):
        return value.get("name") or value.get("displayName") or ""
    return str(value) if value else ""


def sprint_of(value):
    if isinstance(value, list) and value:
        value = value[-1]
    return name_of(value)


def normalize(raw, points_field):
    if isinstance(raw, dict) and "issues" in raw:
        records = raw["issues"]
    elif isinstance(raw, list):
        records = raw
    else:
        raise ValueError("expected {'issues': [...]} or a JSON list of issues")
    issues = []
    for rec in records:
        if not isinstance(rec, dict):
            continue
        f = rec.get("fields", rec)
        points = None
        for cand in ([points_field] if points_field else []) + POINT_FIELD_CANDIDATES:
            if cand and f.get(cand) is not None:
                points = f.get(cand)
                break
        status = name_of(f.get("status")).lower()
        issues.append({
            "key": rec.get("key") or f.get("key") or "?",
            "summary": f.get("summary", ""),
            "status": status,
            "done": status in DONE_STATUSES,
            "started": status not in NOT_STARTED_STATUSES,
            "created": parse_date(f.get("created")),
            "resolved": parse_date(f.get("resolutiondate") or f.get("resolved")),
            "points": float(points) if points is not None else None,
            "sprint": sprint_of(f.get("sprint") or f.get("customfield_10020")),
            "assignee": name_of(f.get("assignee")),
            "priority": name_of(f.get("priority")).lower(),
        })
    return [i for i in issues if i["created"]]


def percentile(sorted_values, pct):
    if not sorted_values:
        return None
    rank = max(1, math.ceil(pct / 100 * len(sorted_values)))
    return sorted_values[rank - 1]


def flow_report(issues, as_of, sle_days, forecast_items, seed):
    done = [i for i in issues if i["done"] and i["resolved"]]
    wip = [i for i in issues if not i["done"] and i["started"]]
    cycles = sorted(max((i["resolved"] - i["created"]).days, 0) for i in done)
    p50, p85, p95 = (percentile(cycles, p) for p in (50, 85, 95))
    span_days = max((as_of - min(i["created"] for i in issues)).days, 7) if issues else 7
    weeks = max(span_days / 7.0, 1.0)
    # Weekly throughput over the FULL observed span (first resolution → as_of),
    # zero-filled: dead weeks are real observations and must be sampleable, or the
    # Monte Carlo forecast biases optimistic (Vacanti).
    weekly_counts = []
    if done:
        first_resolved = min(i["resolved"] for i in done)
        observed_weeks = max(((as_of - first_resolved).days // 7) + 1, 1)
        weekly_counts = [0] * observed_weeks
        for i in done:
            idx = min((i["resolved"] - first_resolved).days // 7, observed_weeks - 1)
            weekly_counts[idx] += 1
    sle = sle_days if sle_days else p85
    conformance = (
        round(100 * sum(1 for c in cycles if c <= sle) / len(cycles), 1)
        if cycles and sle is not None else None
    )
    aging = sorted(
        ({"key": i["key"], "summary": i["summary"][:60],
          "age_days": (as_of - i["created"]).days} for i in wip),
        key=lambda a: -a["age_days"],
    )
    aging_alerts = [a for a in aging if p85 is not None and a["age_days"] > p85]
    report = {
        "mode": "flow",
        "as_of": as_of.isoformat(),
        "counts": {"total": len(issues), "done": len(done), "wip": len(wip)},
        "cycle_time_days": {"p50": p50, "p85": p85, "p95": p95,
                            "basis": "created→resolved (approximation; Jira exports rarely carry an in-progress timestamp)"},
        "throughput": {"done_per_week": round(len(done) / weeks, 2),
                       "weeks_observed": round(weeks, 1)},
        "sle": {"days": sle, "conformance_pct": conformance},
        "work_item_age": aging[:10],
        "aging_wip_alerts": aging_alerts,
        "warnings": [],
    }
    if len(done) < 10:
        report["warnings"].append(
            f"only {len(done)} completed items — flow percentiles are low-confidence below 10")
    if forecast_items:
        if len(weekly_counts) < 4 or len(done) < 10:
            report["warnings"].append(
                "forecast refused: need >= 10 completed items across >= 4 observed calendar "
                "weeks (Vacanti: throughput sampling needs real history; zero-throughput "
                "weeks count as observations)")
        else:
            rng = random.Random(seed)
            samples = weekly_counts
            trials = []
            for _ in range(10000):
                remaining, wk = forecast_items, 0
                while remaining > 0 and wk < 520:
                    remaining -= rng.choice(samples)
                    wk += 1
                trials.append(wk)
            trials.sort()
            report["forecast"] = {
                "items": forecast_items,
                "method": "Monte Carlo over historical weekly throughput (10k trials, seeded)",
                "weeks": {f"p{p}": percentile(trials, p) for p in (50, 70, 85, 95)},
            }
    return report


def sprint_export(issues):
    by_sprint = {}
    for i in issues:
        if i["sprint"]:
            by_sprint.setdefault(i["sprint"], []).append(i)
    if len(by_sprint) < 3:
        print(f"REFUSED: {len(by_sprint)} sprint(s) in snapshot — velocity analysis needs >= 3 "
              "(same gate as velocity_analyzer.py). Widen the JQL date range.", file=sys.stderr)
        return None
    ordered = sorted(by_sprint.items(),
                     key=lambda kv: min(i["created"] for i in kv[1]))
    sprints = []
    for n, (name, items) in enumerate(ordered, 1):
        planned = sum(i["points"] or 0 for i in items)
        completed = sum(i["points"] or 0 for i in items if i["done"])
        starts = min(i["created"] for i in items)
        ends = max((i["resolved"] or i["created"]) for i in items)
        sprints.append({
            "sprint_number": n, "sprint_name": name,
            "start_date": starts.isoformat(), "end_date": ends.isoformat(),
            "planned_points": round(planned, 1), "completed_points": round(completed, 1),
            "added_points": 0, "removed_points": 0,
            "carry_over_points": round(planned - completed, 1) if planned > completed else 0,
            "team_capacity": 0, "working_days": 10,
            "team_size": len({i["assignee"] for i in items if i["assignee"]}),
            "stories": [{
                "id": i["key"], "title": i["summary"][:80], "points": i["points"] or 0,
                "status": "completed" if i["done"] else ("in_progress" if i["started"] else "not_started"),
                "assigned_to": i["assignee"], "created_date": i["created"].isoformat(),
                **({"completed_date": i["resolved"].isoformat()} if i["resolved"] else {}),
                "blocked_days": 0, "priority": i["priority"] or "medium",
            } for i in items],
            "blockers": [],
        })
    return {
        "team_info": {"name": "bridged-from-jira", "size": 0,
                      "scrum_master": "", "product_owner": ""},
        "sprints": sprints,
        "_note": ("Bridged from a Jira snapshot: added/removed/carry-over/capacity and "
                  "ceremonies are not derivable from issue exports — fill them in or accept "
                  "the conservative defaults before scoring sprint health."),
    }


def main() -> int:
    ap = argparse.ArgumentParser(
        description="Bridge a saved Jira MCP search result into flow metrics or "
                    "scrum-master sprint-record JSON.")
    ap.add_argument("--input", help="Path to the saved Jira search JSON ('-' for stdin).")
    ap.add_argument("--to", choices=["flow", "sprint"], default="flow")
    ap.add_argument("--points-field", help="Custom field id carrying story points "
                    "(e.g. customfield_10016).")
    ap.add_argument("--as-of", help="Analysis date YYYY-MM-DD (default: newest date in data).")
    ap.add_argument("--sle-days", type=int, help="Service Level Expectation in days "
                    "(default: the p85 cycle time).")
    ap.add_argument("--forecast", type=int, metavar="N",
                    help="Monte Carlo forecast: weeks to finish N more items.")
    ap.add_argument("--seed", type=int, default=42)
    ap.add_argument("--sample", action="store_true",
                    help="Print a sample input snapshot and exit 0.")
    args = ap.parse_args()

    if args.sample:
        print(json.dumps(SAMPLE_SNAPSHOT, indent=2))
        return 0
    if not args.input:
        ap.error("--input is required (or use --sample to see the expected shape)")
    try:
        raw = json.load(sys.stdin if args.input == "-" else open(args.input, encoding="utf-8"))
        issues = normalize(raw, args.points_field)
    except (OSError, ValueError) as exc:
        print(f"ERROR: cannot read snapshot: {exc}", file=sys.stderr)
        return 2
    if not issues:
        print("ERROR: no issues with a created date found in the snapshot.", file=sys.stderr)
        return 2

    if args.to == "sprint":
        result = sprint_export(issues)
        if result is None:
            return 5
        print(json.dumps(result, indent=2))
        return 0

    as_of = parse_date(args.as_of) if args.as_of else max(
        (i["resolved"] or i["created"]) for i in issues)
    if as_of is None:
        print(f"ERROR: --as-of '{args.as_of}' is not a valid YYYY-MM-DD date.",
              file=sys.stderr)
        return 2
    report = flow_report(issues, as_of, args.sle_days, args.forecast, args.seed)
    print(json.dumps(report, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/pm_goal_router.py (inlined — save as pm_goal_router.py to run)

```python
#!/usr/bin/env python3
"""pm_goal_router.py — deterministic lane classifier for the project-management domain.

Scores a PM goal/inquiry against the 8 sub-skill lanes using keyword signals
(same two-signal threshold discipline as the research-ops / commercial / markdown-html
orchestrators). Emits a routing decision an agent can branch on mechanically.

Exit codes:
  0  confident route emitted (route_to set)
  2  ambiguous — ask ONE clarifying question naming the top two lanes
  3  no signal — do not guess; ask the user to restate the goal
Stdlib only. Deterministic: same text in, same route out.
"""

import argparse
import json
import sys

SIGNALS = {
    "HEALTH": {
        "skill": "senior-pm",
        "path": "project-management/skills/senior-pm",
        "keywords": [
            "project health", "portfolio", "risk register", "risk analysis", "emv",
            "monte carlo", "executive report", "status report", "milestone", "budget",
            "resource capacity", "capacity plan", "raid", "stakeholder satisfaction",
            "program", "watermelon",
        ],
    },
    "SPRINT": {
        "skill": "scrum-master",
        "path": "project-management/skills/scrum-master",
        "keywords": [
            "sprint", "velocity", "retro", "retrospective", "ceremony", "standup",
            "scrum", "burndown", "forecast", "story points", "action item",
            "team health", "flow metrics", "cycle time", "throughput", "wip",
        ],
    },
    "JIRA": {
        "skill": "jira-expert",
        "path": "project-management/skills/jira-expert",
        "keywords": [
            "jql", "jira workflow", "jira board", "automation rule", "issue type",
            "jira filter", "jira report", "jira config", "workflow transition",
            "kanban board", "epic link",
        ],
    },
    "CONFLUENCE": {
        "skill": "confluence-expert",
        "path": "project-management/skills/confluence-expert",
        "keywords": [
            "confluence", "space", "knowledge base", "page tree", "documentation audit",
            "wiki", "page hierarchy", "content governance", "macro",
        ],
    },
    "ADMIN": {
        "skill": "atlassian-admin",
        "path": "project-management/skills/atlassian-admin",
        "keywords": [
            "permission", "sso", "saml", "provisioning", "deactivate user", "group",
            "admin", "security policy", "access control", "marketplace app", "audit log",
        ],
    },
    "TEMPLATES": {
        "skill": "atlassian-templates",
        "path": "project-management/skills/atlassian-templates",
        "keywords": [
            "template", "blueprint", "scaffold", "standardized page", "reusable layout",
            "storage format",
        ],
    },
    "MEETINGS": {
        "skill": "meeting-analyzer",
        "path": "project-management/skills/meeting-analyzer",
        "keywords": [
            "meeting", "transcript", "talk time", "speaking", "filler words",
            "interruption", "facilitation", "1:1", "one-on-one",
        ],
    },
    "COMMS": {
        "skill": "team-communications",
        "path": "project-management/skills/team-communications",
        "keywords": [
            "status update", "3p", "newsletter", "faq", "announcement",
            "stakeholder update", "incident report", "comms", "broadcast",
        ],
    },
}

SAMPLE_GOAL = (
    "our sprints feel off — velocity keeps swinging and the retro action items "
    "never get done"
)


def score(text: str) -> dict:
    low = text.lower()
    scores = {}
    hits = {}
    for lane, spec in SIGNALS.items():
        matched = [kw for kw in spec["keywords"] if kw in low]
        scores[lane] = len(matched)
        hits[lane] = matched
    return {"scores": scores, "hits": hits}


def decide(scores: dict) -> dict:
    ranked = sorted(scores.items(), key=lambda kv: (-kv[1], kv[0]))
    (top_lane, top), (second_lane, second) = ranked[0], ranked[1]
    if top == 0:
        return {"decision": "NO_SIGNAL", "exit": 3}
    if top >= 2 and (second == 0 or top >= 2 * second):
        return {"decision": "ROUTE", "lane": top_lane, "exit": 0}
    candidates = [top_lane] + ([second_lane] if second > 0 else [])
    return {"decision": "ASK", "candidates": candidates, "exit": 2}


def main() -> int:
    ap = argparse.ArgumentParser(
        description="Deterministic lane router for project-management goals."
    )
    src = ap.add_mutually_exclusive_group()
    src.add_argument("--text", help="Goal / inquiry text to classify.")
    src.add_argument("--input", help="Read goal text from a file ('-' for stdin).")
    ap.add_argument("--output", choices=["json", "human"], default="json")
    ap.add_argument("--sample", action="store_true",
                    help="Classify a built-in sample goal and exit.")
    args = ap.parse_args()

    if args.sample:
        text = SAMPLE_GOAL
    elif args.text:
        text = args.text
    elif args.input:
        text = (sys.stdin.read() if args.input == "-"
                else open(args.input, encoding="utf-8").read())
    else:
        ap.error("one of --text, --input, or --sample is required")

    result = score(text)
    verdict = decide(result["scores"])
    out = {
        "goal": text.strip()[:300],
        "scores": {k: v for k, v in result["scores"].items() if v},
        "decision": verdict["decision"],
    }
    if verdict["decision"] == "ROUTE":
        lane = verdict["lane"]
        out["route_to"] = SIGNALS[lane]["skill"]
        out["skill_path"] = SIGNALS[lane]["path"]
        out["matched_signals"] = result["hits"][lane]
    elif verdict["decision"] == "ASK":
        out["candidates"] = [
            {"lane": lane, "skill": SIGNALS[lane]["skill"], "score": result["scores"][lane]}
            for lane in verdict["candidates"]
        ]
        out["instruction"] = ("Ask ONE clarifying question naming both candidate lanes, "
                              "with a recommended answer. Never guess silently.")
    else:
        out["instruction"] = ("No lane signal. Ask the user to restate the goal with the "
                              "deliverable named. Do not route on fuzz.")

    if args.output == "json":
        print(json.dumps(out, indent=2))
    else:
        print(f"Decision: {out['decision']}")
        if "route_to" in out:
            print(f"Route to: {out['route_to']} ({out['skill_path']})")
            print(f"Signals:  {', '.join(out['matched_signals'])}")
        elif "candidates" in out:
            names = " vs ".join(c["skill"] for c in out["candidates"])
            print(f"Ambiguous: {names} — ask one clarifying question.")
        else:
            print("No signal — ask the user to restate the goal.")
    return verdict["exit"]


if __name__ == "__main__":
    sys.exit(main())
```
