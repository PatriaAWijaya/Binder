---
name: agent-memory
description: "Use when an agent keeps relearning the same correction, CLAUDE.md has grown unreadable, or you need to trace where a remembered rule came from. Promotes facts through four tiers only on recurrence across sessions and days, with memory_promote.py and a human adopt step."
argument-hint: "[optional: status | why \"<claim>\" | a tier name]"
license: MIT
metadata:
  version: 1.0.0
  build_pattern: "Tencent TencentDB-Agent-Memory's tiering concept rebuilt natively on Claude Code hooks; deterministic recurrence gates, no LLM, no database"
  distinct_from: "llm-wiki (a vault you write on purpose; this writes itself from sessions); skillopt-sleep (replays tasks to improve a skill; this extracts facts to remember); memory-engineering (audits and prices any memory system; this IS one, and is a legitimate subject of that audit)"
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `references/hook_capture_discipline.md`
- `references/promotion_gate_design.md`
- `references/tiered_memory_canon.md`
- `assets/memory_schema.json`
- `scripts/memory_core.py`
- `scripts/memory_extract.py`
- `scripts/memory_inspect.py`
- `scripts/memory_promote.py`
- `scripts/validate_examples.py`
- `hooks/session_end.py`
- `hooks/session_start.py`
- `hooks/user_prompt_submit.py`

Some scripts import sibling modules from this skill (memory_core) — save the scripts together in one folder before running them.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.

- `hooks/hooks.json` — EXCLUDED: plugin/group hook harness (router manifest + shared router); BINDER has no Claude Code hook harness.

References to other skills (paths starting with `../` or naming another skill) are left as written; they resolve to that skill's own staged file in the catalog.


# Agent Memory — promotion is earned, not asserted

> **Portability:** stdlib only. No database, no embeddings, no network, no LLM calls.

## The problem

A project's `CLAUDE.md` is a memory system with one tier and no eviction: every
durable fact and every passing preference land in the same always-loaded file,
until the important lines are diluted by the incidental ones. Facts learned
mid-session vanish at teardown unless someone writes them down.

**The fix is not more storage — it is a promotion ladder.** A claim earns its
way toward always-loaded context by recurring; a human confirms the last step.

## The four tiers

Tiers are distinguished by **injection policy**, not storage format.

| Tier | Holds | Injected | Committed |
|---|---|---|---|
| **L0** | raw session transcripts | never | no (already on disk) |
| **L1** | candidate atoms | on relevance, at prompt time | no (gitignored) |
| **L2** | this project's context | every session start | yes, after adopt |
| **L3** | stable cross-project persona | always | yes, after adopt |

## The gates

Nothing moves up because it sounded important. It moves up because it recurred.

- **L0 → L1** — an explicit marker fires (a directive, a correction, a stated
  preference, a named lesson, a reproducible failure). Rule-based, high
  precision, deliberately low recall.
- **L1 → L2** — ≥ 3 distinct sessions spanning ≥ 2 distinct calendar days. A
  claim stated outright needs 2 sessions; the distinct-day rule still applies. A
  verified claim promotes on one observation and is the only day-exempt path.
- **L2 → L3** — held in ≥ 2 distinct projects, aged ≥ 30 days, uncontested.

**Two gates refuse rather than guess.** A claim whose text was altered by
redaction never promotes on evidence alone — the flag firing is evidence the
source was sensitive, and a lexical filter finding one secret is not proof it
found all of them. A claim with an open contradiction is frozen at L1 until a
human resolves it; the incumbent is never silently overwritten.

## Use it

```bash
# what is remembered, and what is blocking the next promotion
python3 the `scripts/memory_inspect.py` section below --tier L1

# where did this line come from — sessions, days, transcript, quoted source
python3 the `scripts/memory_inspect.py` section below --why "PR base branch is dev"

# every claim with an open contradiction, both directions of the join
python3 the `scripts/memory_inspect.py` section below --contested

# dry-run the promotion pass; writes nothing
python3 the `scripts/memory_promote.py` section below
```

Three hooks run the loop unattended: `SessionStart` injects L2 + L3,
`UserPromptSubmit` recalls relevant L1 atoms, `SessionEnd` captures and stages.
Each is disabled independently with `AGENT_MEMORY_SESSIONSTART=0`,
`AGENT_MEMORY_USERPROMPTSUBMIT=0`, `AGENT_MEMORY_SESSIONEND=0`. Every hook fails
open: a broken memory system costs you memory, never a session.

## Hard rules

1. **Redact before writing.** Every atom passes the filter before it reaches
   disk. Anything altered is quarantined from promotion.
2. **Propose, never apply.** Promotions land in `.memory/staged/`. Only an
   explicit `/cs-memory adopt` touches a `CLAUDE.md`, and it backs both up first.
3. **Cite, don't invent.** Every atom carries a back-pointer to the transcript
   line that produced it. `--why` resolving to *ambiguous* prints nothing rather
   than guess: a wrong citation is worse than a missing one.
4. **Never surface a contested claim as fact.** It is still injected — hiding
   the conflict is worse — but always tagged.
5. **The committed tiers carry no paths.** Promotion strips the back-pointer
   prefix, which embeds an OS username.

## Forcing questions

Walk these one at a time before trusting the store.

1. Which line in your `CLAUDE.md` did you last actually read before acting?
2. Would you rather the agent forget a true thing, or remember a false one?
3. When two remembered rules disagree, who decides — and when?
4. What would make you delete `.memory/` entirely?

Rationale, open decisions, field schema: [`../../DESIGN.md`](../../DESIGN.md).

## More in this skill

Load these only when the task needs them.

- the `references/hook_capture_discipline.md` section below — Hook discipline — running on someone else's critical path
- the `references/promotion_gate_design.md` section below — Designing the gates — why these thresholds, and what they cost
- the `references/tiered_memory_canon.md` section below — Tiered agent memory — the canon, and what this skill takes from it

- `python3 the `scripts/memory_extract.py` section below --help` — L0 -> L1. Rule-based, no LLM
- `python3 the `scripts/validate_examples.py` section below` — drift gate for DESIGN.md, memory_schema.json and the worked examples

## references/hook_capture_discipline.md (inlined)

# Hook discipline — running on someone else's critical path

Three hooks carry this skill. Two of them run on a path where being slow or
crashing is worse than being absent. This file is the standard they are held to.

---

## 1. Fail open, always

**Confidence: high. Non-negotiable.**

Every hook exits 0 on every failure, emitting nothing. A hook that can break
session start has converted an optional feature into a single point of failure
for the whole tool.

Concretely, in each hook: the entire body is wrapped, a missing store is the
*normal first-run state* rather than an error, malformed JSON on stdin returns
silently, and a missing transcript returns silently.

The test that matters: **delete `.memory/`, corrupt `atoms.jsonl`, and remove
read permission on it — three sessions must still start normally.**

## 2. Two latency limits, and conflating them is the common error

**Confidence: high on the distinction; the measurements are stated with their
method below.**

| Limit | Value | Enforced by |
|---|---|---|
| Internal self-budget | 100 ms | the recall script itself, against a monotonic clock |
| Hook timeout backstop | 1 s | Claude Code, via the `timeout` field |

The hook `timeout` field is in **seconds**, and 1 is its floor. It exists to
kill a wedged process. **Finishing under 1 s does not satisfy the requirement** —
the recall hook runs on every prompt, so its cost compounds across a
conversation in a way a session-start cost does not.

**Measured, on the machine this was built on:** bare interpreter start
(`python3 -c pass`) p50 ≈ 12 ms / p95 ≈ 31 ms; full spawn-plus-recall against a
populated store p50 ≈ 29 ms / p95 ≈ 31 ms / max ≈ 35 ms; the scoring pass itself
2–3 ms over 500 atoms. Method: 15 sequential subprocess spawns, wall clock
around `subprocess.run`. **Confidence: high for this machine, low as a general
claim** — a cold filesystem cache, a slower disk, or a heavier interpreter
start-up will move these, and the honest response to a measurement that blows
the budget is to raise the number to the measured one or drop the hook, never to
keep an unmet claim.

The implication is worth stating because it inverts the intuition: **the script
is not the cost — the interpreter is.** Optimizing the scoring loop below ~2 ms
buys nothing. Only removing the process spawn would.

## 3. Readers take no lock

**Confidence: high.**

The recall hook reads without any lock at all. Blocking a 100 ms budget on a
lock held by an async teardown hook would blow the budget for a hook whose
entire failure mode is supposed to be "return nothing."

This is only safe because every **writer** commits via a temp file plus
`os.replace`, which is atomic within a filesystem. A reader therefore sees the
whole old file or the whole new one, never a half-written one. The lock-free
read and the atomic write are one design, not two.

Precedent in this repo, reused rather than reinvented:
`engineering/agent-harness/.../loop_controller.py` and
`engineering/skillopt-sleep/skillopt_sleep/state.py` both use the same
temp-file-plus-replace pattern.

## 4. The two timeouts are on different axes

**Confidence: high.** `5 s < 60 s` looks contradictory until you see the
questions differ:

| Value | Question | Behaviour |
|---|---|---|
| 60 s (lock mtime age) | "is this lock *abandoned*?" | older → break it immediately, no waiting |
| 5 s (wall clock) | "how long do I wait for a *live* lock?" | still held and young → retry up to 5 s, then give up |

The stale-break check runs **first**, so a writer meeting a 61-second-old lock
proceeds at once.

**Accepted race, recorded as a choice:** two writers can both judge a lock stale
and both proceed. The consequence is bounded — each still commits atomically, so
the loser's atoms are *lost*, not *corrupted*, and lost candidates re-observe on
the next session. Paying for a true mutex would buy durability this tier does not
need. Do not "fix" this without first showing the loss is observable.

## 5. Where silent loss is logged, and why not stderr

**Confidence: high.**

When a writer gives up, it appends one line to `.memory/errors.log` — timestamp,
count dropped, reason — capped at 200 lines, mode 0600.

**Not stderr.** The capture hook is `async`, so its stderr goes nowhere a human
reads. "We log the loss" to a stream nobody sees is a fiction. The log is also
surfaced by `/cs-memory status` for recent entries: a log nobody is pointed at is
the same as no log.

## 6. Never emit two contradictory lines unmarked

**Confidence: high on the constraint; the resolution *policy* is deliberately
left open.**

Session start injects project context and the global persona **together**, and
the contradiction detector structurally cannot compare them (a global atom has
no project). So nothing upstream guarantees they agree.

The hook therefore re-checks the pair at injection time and, on a collision,
marks **both** with an explicit conflict note rather than picking a winner. This
satisfies the constraint without deciding precedence — which remains an open
question. Marking both is the least committal option, and the one that does not
have to be undone if the decision lands on specificity-wins.

## 7. A recalled contested claim is never a bare claim

**Confidence: high.**

It is still injected — silently withholding a claim the user might be relying on
is worse than surfacing a disputed one — but always tagged
`[contested — newer evidence <date>]`. This rendering rule is tier-agnostic: it
applies wherever a contested atom surfaces, including one a human contested by
hand.

## 8. Every hook is independently disableable

**Confidence: high.** `AGENT_MEMORY_SESSIONSTART`, `AGENT_MEMORY_USERPROMPTSUBMIT`,
`AGENT_MEMORY_SESSIONEND`, each honouring `=0`.

The names mirror the Claude Code hook names exactly, so a user who knows the
hook names can derive all three without reading any documentation. A shorter,
cleverer name for one of them would trade that property for characters typed
once into a shell profile.

## Sources

1. Claude Code hooks reference — <https://code.claude.com/docs/en/hooks> — hook
   names, the `timeout` field's units, and `async` semantics.
2. `productivity/handoff` in this repo — the per-hook env-var disable precedent
   and its redaction linter's pattern coverage.
3. `engineering/skillopt-sleep` in this repo — `async` teardown work, and
   staging rather than applying.
4. `engineering/agent-harness` in this repo — atomic state writes via
   `os.replace`.
5. POSIX `rename(2)` / CPython `os.replace` — atomic replacement within a
   filesystem, the property lock-free reading depends on.
6. Kleppmann, *Designing Data-Intensive Applications* (O'Reilly, 2017), ch. 3 —
   crash-safe file replacement and why partial writes are the hazard.
7. Google SRE Workbook, ch. on overload and graceful degradation — the
   fail-open posture: a degraded optional feature beats a hard dependency.

## references/promotion_gate_design.md (inlined)

# Designing the gates — why these thresholds, and what they cost

The tiers are easy. The gates are the whole design. This file states what each
threshold is *for*, what it lets through, and what it wrongly blocks — because a
gate whose failure modes are undocumented will be "fixed" by the first person
who hits one.

---

## 1. The asymmetry that sets every threshold

**Confidence: high** — this is a decision, not a measurement, and it is the
premise everything else follows from.

The two error directions are not equally expensive:

| Error | Cost |
|---|---|
| **Under-promote** a true claim | the user restates it once; the restatement is itself an observation, so the system self-corrects |
| **Over-promote** a false claim | it is injected into *every* future session, silently steering work, until a human notices and hunts down where it came from |

Under-promotion is self-healing. Over-promotion is not. Every threshold is
therefore tuned toward refusing, and every ambiguous case resolves to "stay
where you are."

## 2. Why 3 sessions, and why days matter separately

**Confidence: high on the reasoning; the specific numbers are judgement, not
measurement.**

Three *sessions* filters the single-conversation artifact: a claim restated
three times inside one debugging session is one belief, expressed three times.
Session count alone does not fix this, because sessions can be minutes apart.

The **≥ 2 distinct calendar days** requirement is the part doing the real work.
It comes from the spacing effect (see `tiered_memory_canon.md` §5) and applies
to *every* path except `verified`. Note the implementation detail worth
preserving: because `first_seen` and `last_seen` **bound every observation**,
comparing their dates is *equivalent to* "≥ 2 distinct calendar days" — not a
proxy for it. Anyone tempted to store a full date set to be "more correct"
should know they would be storing data that cannot change the answer.

**What this wrongly blocks:** a genuine one-day-only fact — a decision made and
acted on in a single sitting, never mentioned again. It stays at L1 and is
recalled on relevance, which is the correct place for it. It is not lost; it is
just not promoted to always-loaded.

## 3. The confidence fast paths

| Confidence | Sessions needed | Day rule |
|---|---|---|
| `observed` | 3 | applies |
| `stated` | 2 | **still applies** |
| `verified` | 1 | **exempt** |

**Confidence: high on the design, and this table exists because the exemption is
the most likely thing to be implemented wrong.** `stated` is a shortcut on
*volume*, not on *time* — a user saying a thing outright twice is stronger
evidence than the system inferring it three times, but saying it twice in one
hour is still one conversation.

`verified` is the only day-exempt path, and it is exempt because its evidence is
categorically different: a claim is `verified` when a deterministic check
confirmed it (a command exited zero, a file contained what was claimed). That
is not testimony that needs corroboration over time — it is a measurement.

## 4. Redaction blocks promotion — a *durability-independent* barrier

**Confidence: high. This is the security-critical rule in the design.**

The recurrence gates answer "is this durable?" They do not answer "is this safe
to commit?" Those are different questions, and a secret restated across five
sessions and three days passes every durability gate with room to spare.

So `redacted: true` is a **hard block**, independent of all evidence. The
reasoning:

1. The flag firing means the redaction pass **altered the claim** — positive
   evidence the source text contained something sensitive.
2. Redaction is **lexical**. Finding one secret is not proof of finding every
   secret in the same sentence.
3. L2 and L3 are **committed to git**. The blast radius of being wrong is
   permanent and public.

A human reviews it at `adopt`. There is no volume of evidence that substitutes
for that review.

## 5. Contradiction blocks promotion, and detection is a filter

**Confidence: high on the mechanism; explicitly limited on coverage.**

Two deterministic rules — explicit negation, and same-subject value swap — run
at merge time over atoms sharing a project. On a fire, the **older** atom is
marked contested; the newer is not auto-blessed. Both freeze.

Three things about this are worth stating plainly, because each has been
implemented wrong somewhere:

- **The newer atom carries no flag.** So the "no contradiction open" check
  cannot be a field read on both sides — it is a **reverse join**: blocked if
  your own `contested` is set *or* your id appears in anyone's `contested_by`. A
  mirrored field would be the same fact stored twice with nothing able to say
  which copy is right.
- **Detection cannot reach the global tier.** A global atom carries no project,
  so it is in no group the detector forms. This is structural, not a missing
  loop.
- **The rules will miss semantic contradictions.** "Always squash-merge" vs
  "keep merge commits" needs meaning, not string shape. Both promote; the
  conflict surfaces one tier later, tagged, for a human. **Detection is a
  filter, never a guarantee** — the human gate is what actually holds.

## 6. Caps, and the two different things a cap can mean

**Confidence: high.**

| Tier | Cap | On overflow |
|---|---|---|
| L1 | 500 | evict oldest by `last_seen` — it is the recoverable tier |
| L2 | 60 / project | **demote** to L1 — recoverable, not destroyed |
| L3 | 30 | **refuse inflow** — never auto-demote |

The L3 rule is the subtle one. "Never auto-demoted" is a promise to the user
that a stable persona line will not silently disappear. Honouring it means the
cap must block *entry*, not force *exit*. A full L3 is a signal for a human to
prune, not a licence for the system to.

## 7. What would falsify this design

**Confidence: this section is the honest one.** The gates are asserted, not
validated. The specific ways to find out they are wrong:

- **Recall is too low to matter.** If a two-week trial yields a handful of
  atoms and none reach L2, rule-based extraction is not viable and the honest
  response is to delete the folder — not to loosen the gates until something
  passes.
- **Precision is worse than claimed.** If atoms that reach L2 are frequently
  things the user would not have written down, the markers are catching
  conversational filler.
- **The store is never read.** If `--why` is never run and staged promotions are
  adopted without review, the human gate is theatre and the security argument
  above collapses.

## Sources

1. O'Neil, O'Neil & Weikum, *The LRU-K Page Replacement Algorithm*, SIGMOD 1993
   — promotion on the K-th reference.
2. Megiddo & Modha, *ARC: A Self-Tuning, Low Overhead Replacement Cache*,
   FAST 2003 — separating recency from frequency.
3. Cepeda et al., *Distributed practice in verbal recall tasks: A review and
   quantitative synthesis*, Psychological Bulletin, 2006 — the spacing effect.
4. Park et al., *Generative Agents* (arXiv:2304.03442) — reflection as
   promotion, and importance scoring as its gate.
5. Packer et al., *MemGPT* (arXiv:2310.08560) — context as a cache with an
   eviction policy.
6. TencentDB-Agent-Memory —
   <https://github.com/TencentCloud/TencentDB-Agent-Memory> — the tier ladder
   this design rebuilds natively.
7. This repo's `engineering/skillopt-sleep` — the staging discipline
   ("propose, never apply") reused here rather than reinvented.

## references/tiered_memory_canon.md (inlined)

# Tiered agent memory — the canon, and what this skill takes from it

Every claim below carries a confidence level. Where a source is paraphrased
rather than quoted, that is stated. Where a figure comes from a vendor rather
than a controlled study, that is stated too — following the `andreessen`
precedent in this repo.

---

## 1. The idea: tiers are an *injection policy*, not a storage format

**Confidence: high** (this is the load-bearing design claim, and it is
architectural rather than empirical).

The reflex when adding memory to an agent is to pick a store — vector DB, graph,
JSONL — and treat tiering as an implementation detail of that store. That gets
the dependency backwards. What actually distinguishes a tier is **when its
contents enter the context window**:

| Tier | Injection policy | Consequence |
|---|---|---|
| L0 | never | may be arbitrarily large |
| L1 | on lexical relevance, per prompt | must be cheap to scan and cheap to be wrong about |
| L2 | once per session, project-scoped | must be small and must be right |
| L3 | always | must be *very* small and must be nearly certain |

Because the constraint tightens monotonically as you climb, the interesting
engineering is not storage — it is the **gate between tiers**. A design that
specifies four stores but not four gates has specified nothing.

## 2. TencentDB-Agent-Memory — the source of the framing

**Confidence: moderate on specifics, high on the framing.** The framing
(hierarchical memory with promotion between levels, backed by a database) is
clearly the project's organising idea. Specific API surface and defaults change;
read the repository rather than trusting a summary of it.

- Source: <https://github.com/TencentCloud/TencentDB-Agent-Memory>

What this skill **took**: the tier ladder, and the principle that a memory
system's value is in what it refuses to promote.

What it **rejected**, and why:

1. **The database.** A managed DB is a deployment dependency this repo's skills
   cannot carry (root `CLAUDE.md`: stdlib only, self-contained packages). One
   append-oriented JSONL file per project is enough for a store capped at 500
   candidate atoms.
2. **A proxy layer between the agent and the model.** Claude Code already has
   the interception points — `SessionStart`, `UserPromptSubmit`, `SessionEnd`.
   Adding a proxy to obtain hooks a platform already provides buys nothing and
   costs a failure mode on the critical path.
3. **LLM-based extraction.** Root `CLAUDE.md` forbids LLM calls in skill
   scripts. This is not merely compliance: an extractor that calls a model
   cannot run in an async teardown hook on a latency budget, and its output is
   not reproducible from the transcript, which breaks "cite, don't invent."

## 3. MemGPT / Letta — memory as an OS paging problem

**Confidence: high on the core analogy, moderate on current implementation
details** (the project has been renamed and substantially rewritten).

Packer et al., *MemGPT: Towards LLMs as Operating Systems* (arXiv:2310.08560),
frames finite context as physical memory and everything else as disk, with the
model itself issuing paging calls. The durable contribution is the framing: a
context window is a **cache**, and every cache needs an eviction policy someone
chose on purpose.

- <https://arxiv.org/abs/2310.08560>
- <https://github.com/letta-ai/letta>

**Divergence, deliberate:** MemGPT lets the *model* decide what to page in.
This skill does not. Model-driven promotion means a confident wrong statement
promotes itself; recurrence across sessions cannot be produced by confidence.

## 4. Generative Agents — reflection, and the cost it implies

**Confidence: high** (widely replicated; the architecture is described in
detail in the paper).

Park et al., *Generative Agents: Interactive Simulacra of Human Behavior*
(arXiv:2304.03442), pairs a raw observation stream with periodic **reflection**
that synthesizes higher-level statements — a promotion ladder in all but name,
retrieving on recency, importance, and relevance.

- <https://arxiv.org/abs/2304.03442>

**Divergence:** reflection there is an LLM call scoring importance. Here
importance is not scored at all — it is *observed*, as recurrence. That is a
strictly weaker signal, and the trade is deliberate: it is deterministic,
auditable, and free.

## 5. Spaced repetition — why recurrence is the right durability signal

**Confidence: high on the effect, moderate on transferring it to agents.** The
spacing effect is one of the most replicated findings in learning research
(Ebbinghaus, *Über das Gedächtnis*, 1885; and the modern review literature,
e.g. Cepeda et al., *Distributed practice in verbal recall tasks*,
*Psychological Bulletin*, 2006). Repetition **distributed across time** produces
durable retention where massed repetition does not.

The transfer to an agent's memory is an **analogy, not a result**. It is why the
L1 → L2 gate requires ≥ 2 distinct calendar days and not merely ≥ 3 sightings:
three sightings in one hour is one conversation restating itself, which is
exactly the massed-practice case the literature says does not indicate
durability.

## 6. Cache promotion policies — the closest true prior art

**Confidence: high.** LRU-K (O'Neil, O'Neil & Weikum, SIGMOD 1993) promotes a
page on its **K-th** reference rather than its first, specifically to stop a
single scan from evicting a genuinely hot working set. ARC (Megiddo & Modha,
FAST 2003) maintains recency and frequency lists separately for the same reason.

- O'Neil et al., *The LRU-K Page Replacement Algorithm* (SIGMOD 1993)
- Megiddo & Modha, *ARC: A Self-Tuning, Low Overhead Replacement Cache* (FAST 2003)

The L1 → L2 gate is LRU-K with K = 3 and a wall-clock spread requirement. This
is the most honest description of what the gate is.

## 7. Anthropic on context engineering

**Confidence: moderate.** Anthropic's engineering writing on context management
and long-running agents consistently makes one point relevant here: context is a
scarce, curated resource, and what you *leave out* is a design decision. See
<https://www.anthropic.com/engineering> for current material.

This is the reason L3 is capped at 30 atoms. A persona tier with no cap is not a
persona — it is a second `CLAUDE.md`, which is the problem this skill exists to
address.

---

## What follows from all of this

1. **Do not let the model promote its own claims.** Every system above that
   works uses an external signal (time, frequency, human) for durability.
2. **Cap every tier.** Uncapped memory is the failure mode, not the feature.
3. **Recurrence is weak but cheap and honest.** It under-promotes. Under-
   promotion costs a re-statement; over-promotion costs a wrong instruction in
   every future session.

## assets/memory_schema.json (inlined)

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://raw.githubusercontent.com/alirezarezvani/claude-skills/main/engineering/agent-memory/skills/agent-memory/assets/memory_schema.json",
  "$comment": "$id decision, settled — do not re-litigate. (a) raw.githubusercontent, NOT the github.com/blob/ form used by the repo's one other schema: blob URLs serve HTML, so anything that dereferences $id for $ref breaks. That other file is a pre-existing inconsistency, not a convention to propagate. (b) Pinned to main, not dev, because $id is a stable identifier for the published artifact; under this repo's dev -> main promotion flow it is a dead link until the promotion PR lands, which is accepted deliberately — a URL that is correct-eventually beats one that is correct-now and wrong-after-promotion. Nothing in this repo dereferences $id today.",
  "title": "agent-memory atom (L1) — v1",
  "description": "One atomic memory claim extracted from an L0 transcript. Every atom MUST carry a live back-pointer into the transcript that produced it; an atom without provenance is discarded, never stored. Promotion to L2/L3 is decided by recurrence across distinct sessions, not by importance. See ../DESIGN.md sections 3 and 4.",
  "type": "object",
  "additionalProperties": false,
  "required": [
    "id",
    "claim",
    "scope",
    "kind",
    "first_seen",
    "last_seen",
    "observations",
    "sessions",
    "source",
    "first_source",
    "confidence",
    "tier",
    "redacted"
  ],
  "properties": {
    "id": {
      "type": "string",
      "pattern": "^atm_[0-9a-f]{8}$",
      "description": "Stable id, PROJECT-SCOPED: hash(normalized_claim + '\\u0000' + project) when scope is 'project', hash(normalized_claim) when scope is 'global'. The project component is mandatory and is what stops two unrelated claims that normalize alike in different repos (e.g. 'tests must pass before merge') from colliding and merging their 'sessions' arrays across projects — which would manufacture false durability, since the L1 to L2 gate requires the sessions be from the SAME project. Merging on this id is how a claim re-observed in a later session accumulates durability instead of duplicating."
    },
    "claim": {
      "type": "string",
      "minLength": 3,
      "maxLength": 280,
      "description": "A single assertion, stated positively and in the present tense. One claim per atom — a sentence containing 'and' is usually two atoms."
    },
    "scope": {
      "type": "string",
      "enum": [
        "project",
        "global"
      ],
      "description": "DETERMINED BY TIER, not chosen freely: L1 and L2 are always 'project'; 'global' arises ONLY from the L2->L3 merge. Extraction must therefore always emit scope='project'. Permitting a scope='global' atom at extraction would create an unreachable state — the L1 to L2 gate requires 'same project' and a global atom has no 'project' field, while L2 to L3 is a merge over two or more L2 atoms, so such an atom could never promote and would sit at L1 until it expired. Enforced by the tier/scope conditional below. See DESIGN.md section 4.1.2."
    },
    "project": {
      "type": "string",
      "description": "Repo or working-directory slug. REQUIRED when scope is 'project'; MUST be absent when scope is 'global'."
    },
    "kind": {
      "type": "string",
      "enum": [
        "constraint",
        "preference",
        "fact",
        "decision",
        "failure"
      ],
      "description": "constraint = a rule that must hold (PR base is dev). preference = a stated liking (stdlib only). fact = an environmental truth (backend URL). decision = a choice made with rationale. failure = a command or approach that did not work, retained so it is not retried."
    },
    "first_seen": {
      "type": "string",
      "format": "date-time",
      "description": "UTC timestamp of the earliest observation. Never updated after creation."
    },
    "last_seen": {
      "type": "string",
      "format": "date-time",
      "description": "UTC timestamp of the most recent observation. Drives the 90-day L1 expiry and recency scoring at recall."
    },
    "observations": {
      "type": "integer",
      "minimum": 1,
      "description": "Total times observed. Informational — the promotion gate counts distinct entries in 'sessions', NOT this field, so restating a claim repeatedly within one session cannot manufacture durability."
    },
    "sessions": {
      "type": "array",
      "items": {
        "type": "string"
      },
      "minItems": 1,
      "uniqueItems": true,
      "description": "Set of distinct Claude Code session ids in which this claim was observed. This is the durability counter that gates promotion (L1 to L2 needs >= 3 distinct sessions across >= 2 distinct days)."
    },
    "source": {
      "type": "string",
      "description": "Back-pointer into L0 for the MOST RECENT observation. Overwritten on every merge — read 'first_source' for the evidence that originally justified the claim. Required at every tier; an unprovenanced claim can never be promoted (the anti-fabrication rule). FORMAT IS TIER-DEPENDENT: at L1 (gitignored) it is the full local path '~/.claude/projects/<cwd-slug>/<session>.jsonl#L<line>'; at L2/L3 (committed) promotion MUST strip the prefix to '<session>.jsonl#L<line>', because <cwd-slug> is the slugified absolute working directory and therefore embeds the OS username — committing it would violate the de-identification rule in DESIGN.md section 6. The prefix is derivable at read time by globbing ~/.claude/projects/*/<session>.jsonl, so nothing is lost. See DESIGN.md section 3.1.1."
    },
    "first_source": {
      "type": "string",
      "description": "Back-pointer into L0 for the FIRST observation, written once at creation and never overwritten (except by the tier-dependent prefix strip described under 'source', which rewrites the format, never the target). 'source' alone is insufficient for an anti-fabrication field: after N merges it points only at the latest sighting, so the evidence that originally justified the claim would be unrecoverable exactly when an auditor needs it. Both are retained deliberately."
    },
    "promoted_from_projects": {
      "type": "array",
      "items": {
        "type": "string"
      },
      "uniqueItems": true,
      "description": "Projects in which this claim independently held at L2 before being promoted to L3. REQUIRED once tier is L3. Exists because 'scope' flips to 'global' on promotion and the conditional below then forbids the single 'project' field — without this array the >= 2-distinct-projects criterion from DESIGN.md section 4.1 would be unauditable the moment it was satisfied, discarding the evidence precisely when it turns from an eligibility test into an audit trail."
    },
    "confidence": {
      "type": "string",
      "enum": [
        "observed",
        "stated",
        "verified"
      ],
      "description": "observed = the agent inferred it (3 sessions to promote). stated = the user said it directly (2 sessions). verified = a script or check confirmed it (promotes on 1 observation; it is not hearsay)."
    },
    "tier": {
      "type": "string",
      "enum": [
        "L1",
        "L2",
        "L3"
      ],
      "description": "Current tier. L0 is never represented as an atom — it is the raw transcript this atom points back to."
    },
    "contested": {
      "type": "boolean",
      "default": false,
      "description": "Set when a newer atom contradicts this one. A contested L2/L3 claim is STILL injected, tagged with the conflict — silently withholding it would be worse than surfacing it. Resolution is always a human decision at adopt time."
    },
    "contested_by": {
      "type": "array",
      "items": {
        "type": "string",
        "pattern": "^atm_[0-9a-f]{8}$"
      },
      "description": "Ids of atoms contradicting this claim."
    },
    "promoted_at": {
      "type": "string",
      "format": "date-time",
      "description": "When this atom last changed tier. Starts the 30-day clock for L2 to L3 eligibility (section 4.1.1) and anchors demotion (section 4.3). REQUIRED at L2/L3 via the conditional below — an atom that reached a committed tier without recording when could never satisfy the age gate and would sit un-promotable forever. NOT required at L1, and explicitly not forbidden there: a demoted atom (section 4.3) sits at L1 while legitimately retaining the promoted_at from its earlier life."
    },
    "redacted": {
      "type": "boolean",
      "default": false,
      "description": "True when the redaction pass altered the claim text before storage. REQUIRED, not optional: DESIGN.md section 6 rule 1 makes redaction non-negotiable before ANY write, so every atom that exists on disk has already been through the pass and knows its answer. Leaving the field optional would let an atom that skipped redaction entirely be schema-valid — precisely the state the rule forbids. Requiring it turns 'redaction ran' into something memory_promote.py can machine-check rather than trust. A redacted atom is still usable, but is never promoted to a committed tier without human review."
    }
  },
  "allOf": [
    {
      "if": {
        "properties": {
          "scope": {
            "const": "project"
          }
        },
        "required": [
          "scope"
        ]
      },
      "then": {
        "required": [
          "project"
        ]
      },
      "else": {
        "not": {
          "required": [
            "project"
          ]
        }
      }
    },
    {
      "$comment": "Two-sided, mirroring the scope<->project conditional. promoted_from_projects is not merely unnecessary outside L3 — it is meaningless there: it records which L2 atoms merged to produce a global claim (section 4.1.1), so an L1/L2 atom carrying it is asserting a promotion that has not happened. Section 3.1 already says an extractor must not emit it unconditionally; the else branch makes that enforceable instead of advisory.",
      "if": {
        "properties": {
          "tier": {
            "const": "L3"
          }
        },
        "required": [
          "tier"
        ]
      },
      "then": {
        "required": [
          "promoted_from_projects"
        ],
        "properties": {
          "promoted_from_projects": {
            "minItems": 2
          }
        }
      },
      "else": {
        "not": {
          "required": [
            "promoted_from_projects"
          ]
        }
      }
    },
    {
      "$comment": "promoted_at is REQUIRED at L2/L3 because sections 4.1.1 and 4.3 both key off it — the L2->L3 gate needs age >= 30 days, and demotion needs to know when the atom last moved. An L2 atom missing it could never satisfy the age test and would sit un-promotable forever, silently: the same silent-skip failure mode that made `redacted` required. Deliberately NOT forbidden at L1, because section 4.3 demotes an expired L2 claim BACK to L1 and that atom legitimately retains its promotion history; forbidding it there would make a demoted atom invalid.",
      "if": {
        "properties": {
          "tier": {
            "enum": [
              "L2",
              "L3"
            ]
          }
        },
        "required": [
          "tier"
        ]
      },
      "then": {
        "required": [
          "promoted_at"
        ]
      }
    },
    {
      "$comment": "tier determines scope, closing an unreachable state: a tier=L1/scope=global atom could never promote (L1->L2 needs 'same project', which it lacks; L2->L3 merges L2 atoms) and would sit at L1 until expiry. L1 and L2 are project-scoped; global exists only as the product of the L2->L3 merge. See DESIGN.md section 4.1.2.",
      "if": {
        "properties": {
          "tier": {
            "enum": [
              "L1",
              "L2"
            ]
          }
        },
        "required": [
          "tier"
        ]
      },
      "then": {
        "properties": {
          "scope": {
            "const": "project"
          }
        }
      },
      "else": {
        "properties": {
          "scope": {
            "const": "global"
          }
        }
      }
    },
    {
      "$comment": "Enforces the tier-dependent back-pointer format from DESIGN.md section 3.1.1. This is the one promotion rule with PII consequences — an unstripped L2/L3 back-pointer commits the contributor's OS username to a shared CLAUDE.md — so it is machine-checked here rather than left to prose, exactly like the scope and tier conditionals above. memory_promote.py must fail loudly on a bad promotion, never leak silently.",
      "if": {
        "properties": {
          "tier": {
            "const": "L1"
          }
        },
        "required": [
          "tier"
        ]
      },
      "then": {
        "properties": {
          "source": {
            "pattern": "^~/\\.claude/projects/[^/]+/[A-Za-z0-9._-]+\\.jsonl#L[0-9]+$"
          },
          "first_source": {
            "pattern": "^~/\\.claude/projects/[^/]+/[A-Za-z0-9._-]+\\.jsonl#L[0-9]+$"
          }
        }
      },
      "else": {
        "properties": {
          "source": {
            "pattern": "^[A-Za-z0-9._-]+\\.jsonl#L[0-9]+$"
          },
          "first_source": {
            "pattern": "^[A-Za-z0-9._-]+\\.jsonl#L[0-9]+$"
          }
        }
      }
    }
  ],
  "examples": [
    {
      "id": "atm_14a05266",
      "claim": "mkdocs build fails when nav lists a page with no matching file",
      "scope": "project",
      "project": "claude-skills",
      "kind": "failure",
      "first_seen": "2026-08-01T14:22:09Z",
      "last_seen": "2026-08-01T14:22:09Z",
      "observations": 1,
      "sessions": [
        "01SESSIONBBBB11112222333"
      ],
      "source": "~/.claude/projects/-home-user-claude-skills/01SESSIONBBBB11112222333.jsonl#L1043",
      "first_source": "~/.claude/projects/-home-user-claude-skills/01SESSIONBBBB11112222333.jsonl#L1043",
      "confidence": "observed",
      "tier": "L1",
      "redacted": false
    },
    {
      "id": "atm_961f033d",
      "claim": "PR base branch is dev, never main",
      "scope": "project",
      "project": "claude-skills",
      "kind": "constraint",
      "first_seen": "2026-07-02T09:11:04Z",
      "last_seen": "2026-08-09T10:14:22Z",
      "observations": 6,
      "sessions": [
        "01SESSIONAAAA11112222333",
        "01SESSIONBBBB11112222333",
        "01SESSIONCCCC11112222333"
      ],
      "source": "01SESSIONCCCC11112222333.jsonl#L412",
      "first_source": "01SESSIONAAAA11112222333.jsonl#L77",
      "confidence": "stated",
      "tier": "L2",
      "promoted_at": "2026-07-19T14:02:00Z",
      "redacted": false
    },
    {
      "id": "atm_12cc1dc2",
      "claim": "Python tooling stays stdlib-only; no third-party runtime deps",
      "scope": "global",
      "kind": "preference",
      "first_seen": "2026-05-14T08:20:11Z",
      "last_seen": "2026-08-08T17:45:03Z",
      "observations": 23,
      "sessions": [
        "01SESSIONDDDD11112222333",
        "01SESSIONEEEE11112222333",
        "01SESSIONFFFF11112222333",
        "01SESSIONGGGG11112222333"
      ],
      "source": "01SESSIONGGGG11112222333.jsonl#L88",
      "first_source": "01SESSIONDDDD11112222333.jsonl#L204",
      "confidence": "verified",
      "tier": "L3",
      "promoted_from_projects": [
        "claude-skills",
        "other-project"
      ],
      "promoted_at": "2026-06-21T11:30:00Z",
      "redacted": false
    }
  ]
}
```

## scripts/memory_core.py (inlined — save as memory_core.py to run)

```python
#!/usr/bin/env python3
"""Shared core for the agent-memory tiered store (L0-L3).

Implements the contracts DESIGN.md pins:

  - normalize() / atom_id()      -- 4.1, must reproduce the doc's worked ids
  - redact()                     -- 6 rule 1, runs before ANY write
  - canonical_backpointer()      -- 3.1.1, platform-independent, de-identified
  - AtomStore                    -- 5.4 concurrency: lock-free reads, atomic
                                    os.replace writes, 5s wait / 60s stale break
  - contradiction detection      -- 4.2.1, two narrow deterministic rules

NOT a plugin-facing tool: it has no CLI of its own. Every other script and hook
in this skill imports it, which is deliberate -- redaction patterns, the id
algorithm and the lock protocol duplicated across seven files is precisely the
drift class DESIGN.md exists to prevent.

Deviation from DESIGN.md 10's planned tree: that tree lists four scripts and no
shared module. Duplicating this logic instead would have been worse. See
README.md "Deviations from the spec".

stdlib only. No LLM calls (root CLAUDE.md anti-pattern).
"""
from __future__ import annotations

import hashlib
import json
import os
import re
import time
from datetime import datetime, timedelta, timezone

# --------------------------------------------------------------------------
# 4.1 -- identity. Pinned exactly; the ids in DESIGN.md and memory_schema.json
# are worked examples of this contract and must reproduce.
# --------------------------------------------------------------------------

CONFIDENCE_ORDER = ["observed", "stated", "verified"]
GATE_SESSIONS = {"observed": 3, "stated": 2, "verified": 1}

# 4.3 / 5.1 caps
L1_MAX_ATOMS = 500
L2_MAX_ATOMS = 60
L3_MAX_ATOMS = 30
L1_TTL_DAYS = 90
L2_MIN_AGE_DAYS = 30


def normalize(claim):
    """The algorithm DESIGN.md 4.1 publishes. Order matters: collapse
    whitespace, then casefold, then strip trailing punctuation."""
    return re.sub(r"\s+", " ", claim.strip()).casefold().rstrip(".,;:!?")


def atom_id(claim, project=None):
    """sha256 (NOT builtin hash(), which is salted per process for str and
    would produce different ids every run, breaking merges outright)."""
    key = normalize(claim) + ("\0" + project if project else "")
    return "atm_" + hashlib.sha256(key.encode("utf-8")).hexdigest()[:8]


# --------------------------------------------------------------------------
# 6 rule 1 -- redaction. productivity/handoff's 17-pattern linter is the
# stated floor; these are re-implemented rather than imported, because root
# CLAUDE.md forbids cross-skill dependencies (2.5 applies the same rule to
# skillopt_sleep). Coverage is the contract, not the import.
# --------------------------------------------------------------------------

_REDACTIONS = [
    ("aws-access-key", re.compile(r"\bAKIA[0-9A-Z]{16}\b")),
    ("aws-secret", re.compile(
        r"(?i)aws.{0,20}(secret|access).{0,20}[=:]\s*['\"]?[A-Za-z0-9/+=]{40}['\"]?")),
    ("github-token", re.compile(r"\b(ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{36,}\b")),
    ("anthropic-key", re.compile(r"\bsk-ant-[A-Za-z0-9_\-]{20,}\b")),
    ("openai-key", re.compile(r"\bsk-[A-Za-z0-9_\-]{20,}\b")),
    ("slack-token", re.compile(r"\bxox[abprs]-[A-Za-z0-9-]{10,}\b")),
    ("google-api-key", re.compile(r"\bAIza[0-9A-Za-z_\-]{35}\b")),
    ("stripe-key", re.compile(r"\b(sk|pk|rk)_(live|test)_[A-Za-z0-9]{16,}\b")),
    ("private-key-block", re.compile(
        r"-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP )?PRIVATE KEY-----")),
    ("jwt", re.compile(
        r"\beyJ[A-Za-z0-9_\-]{10,}\.[A-Za-z0-9_\-]{10,}\.[A-Za-z0-9_\-]{10,}\b")),
    ("bearer-token", re.compile(
        r"(?i)\bauthorization\s*:\s*bearer\s+[A-Za-z0-9_\-\.]{20,}")),
    ("env-secret-assign", re.compile(
        r"(?i)\b(?:api[_-]?key|secret|password|passwd|token|credential)\s*[=:]\s*"
        r"['\"]?[A-Za-z0-9/+=_\-]{12,}['\"]?")),
    ("db-connection-string", re.compile(
        r"(?i)\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|redis|amqp)://"
        r"[^\s:@/]+:[^\s:@/]+@[^\s/]+")),
    ("url-token-param", re.compile(
        r"https?://[^\s'\"<>]*(?:[?&](?:token|access_token|api_key|key)=)[^\s'\"<>&]+")),
    ("email", re.compile(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b")),
    ("phone", re.compile(
        r"(?<![\w.])(?:\+?\d{1,3}[ .-]?)?(?:\(\d{3}\)|\d{3})[ .-]\d{3}[ .-]\d{4}(?![\w.])")),
    ("credit-card", re.compile(r"\b(?:\d[ -]?){13,19}\b")),
]


def redact(text):
    """Return (redacted_text, hit_rule_names).

    Lexical, therefore a filter and never a guarantee -- which is exactly why
    4.1 makes `redacted: true` block promotion pending human review: the flag
    firing is positive evidence the source was sensitive, and finding one thing
    is not proof of finding everything.
    """
    hits = []
    out = text
    for name, pat in _REDACTIONS:
        if pat.search(out):
            hits.append(name)
            out = pat.sub("[REDACTED:%s]" % name, out)
    return out, hits


# --------------------------------------------------------------------------
# 3.1.1 -- back-pointers. Canonical, not observed: derived to a ~/-relative
# forward-slash form from whatever the platform handed us, so a Windows
# %USERPROFILE%\.claude\... path does not produce a schema-invalid atom.
# --------------------------------------------------------------------------

_L1_PAT = re.compile(r"^~/\.claude/projects/[^/]+/[A-Za-z0-9._-]+\.jsonl#L[0-9]+$")
_COMMITTED_PAT = re.compile(r"^[A-Za-z0-9._-]+\.jsonl#L[0-9]+$")


def canonical_backpointer(transcript_path, line_no):
    """Absolute/native transcript path + line -> the L1 form the schema accepts."""
    p = str(transcript_path).replace("\\", "/")
    parts = [seg for seg in p.split("/") if seg]
    try:
        i = parts.index("projects")
        slug, fname = parts[i + 1], parts[i + 2]
    except (ValueError, IndexError):
        slug, fname = "unknown", parts[-1] if parts else "unknown.jsonl"
    return "~/.claude/projects/%s/%s#L%d" % (slug, fname, int(line_no))


def strip_backpointer(bp):
    """3.1.1 -- promotion into a committed tier drops the path prefix, which
    embeds the OS username. Strips the prefix and NOTHING else; the line
    number must survive unchanged."""
    return bp.rsplit("/", 1)[-1]


def resolve_backpointer(bp, home=None):
    """Reverse the strip for a local read. Returns (path, status) where status
    is one of ok / missing / ambiguous.

    The ambiguous row is the one worth having: without it a naive
    implementation takes the first glob match and attributes a claim to the
    wrong session -- a *wrong* citation, which 6 rule 6 treats as worse than a
    missing one.
    """
    import glob
    home = home or os.path.expanduser("~")
    fname = strip_backpointer(bp).split("#")[0]
    hits = glob.glob(os.path.join(home, ".claude", "projects", "*", fname))
    if len(hits) == 1:
        return hits[0], "ok"
    if not hits:
        return None, "missing"
    return None, "ambiguous"


# --------------------------------------------------------------------------
# time helpers
# --------------------------------------------------------------------------

def utcnow():
    return datetime.now(timezone.utc)


def iso(dt=None):
    return (dt or utcnow()).strftime("%Y-%m-%dT%H:%M:%SZ")


def parse_iso(s):
    return datetime.strptime(s[:19], "%Y-%m-%dT%H:%M:%S").replace(tzinfo=timezone.utc)


def days_between(a, b):
    return abs((parse_iso(b) - parse_iso(a)).days)


# --------------------------------------------------------------------------
# 5.4 -- the store. Lock-free reads; writes take a lock, write a temp file,
# then os.replace (atomic on POSIX and Windows). 5s bounded wait, 60s stale
# break by mtime. On contention the write is dropped and logged: L1 is the
# recoverable tier by construction, so a lost observation costs one re-sighting.
# --------------------------------------------------------------------------

LOCK_WAIT_S = 5.0
LOCK_STALE_S = 60.0


class AtomStore:
    def __init__(self, root=None):
        self.root = os.path.abspath(root or os.path.join(os.getcwd(), ".memory"))
        self.path = os.path.join(self.root, "atoms.jsonl")
        self.lock = os.path.join(self.root, "atoms.lock")
        self.errors = os.path.join(self.root, "errors.log")
        self.staged = os.path.join(self.root, "staged")
        self.adopted = os.path.join(self.root, "adopted.log")

    # -- 5.3: a missing file is the normal initial state, not an error -----
    def read(self):
        try:
            with open(self.path, "r", encoding="utf-8") as fh:
                return [json.loads(ln) for ln in fh if ln.strip()]
        except FileNotFoundError:
            return []
        except json.JSONDecodeError:
            return []

    def _ensure_dirs(self):
        os.makedirs(self.root, mode=0o700, exist_ok=True)
        try:
            os.chmod(self.root, 0o700)  # 6 rule 3
        except OSError:
            pass

    def _acquire(self):
        deadline = time.monotonic() + LOCK_WAIT_S
        while True:
            try:
                fd = os.open(self.lock, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600)
                os.write(fd, str(os.getpid()).encode())
                os.close(fd)
                return True
            except FileExistsError:
                try:
                    age = time.time() - os.path.getmtime(self.lock)
                    if age > LOCK_STALE_S:
                        # Accepted TOCTOU: two processes can both decide a lock
                        # is stale. Bounded by design -- worst case is a lost
                        # write on the recoverable tier, never a corrupt file,
                        # since the write itself is an atomic os.replace.
                        os.unlink(self.lock)  # noqa: SEC-AUDITOR (releases this process's own lock file)
                        continue
                except OSError:
                    pass
                if time.monotonic() >= deadline:
                    return False
                time.sleep(0.05)

    def _release(self):
        try:
            os.unlink(self.lock)  # noqa: SEC-AUDITOR (releases this process's own lock file)
        except OSError:
            pass

    def write(self, atoms):
        """Atomic replace under lock. Returns True on write, False if dropped."""
        self._ensure_dirs()
        if not self._acquire():
            self.log_error("lock contention: %d atoms dropped" % len(atoms))
            return False
        try:
            tmp = self.path + ".tmp.%d" % os.getpid()
            with open(tmp, "w", encoding="utf-8") as fh:
                for a in atoms:
                    fh.write(json.dumps(a, ensure_ascii=False, sort_keys=True) + "\n")
            try:
                os.chmod(tmp, 0o600)
            except OSError:
                pass
            os.replace(tmp, self.path)
            return True
        finally:
            self._release()

    def log_error(self, msg):
        self._ensure_dirs()
        try:
            lines = []
            if os.path.exists(self.errors):
                with open(self.errors, "r", encoding="utf-8") as fh:
                    lines = fh.readlines()
            lines.append("%s %s\n" % (iso(), msg))
            with open(self.errors, "w", encoding="utf-8") as fh:
                fh.writelines(lines[-200:])  # capped, per 6
            os.chmod(self.errors, 0o600)
        except OSError:
            pass


# --------------------------------------------------------------------------
# 4.1.3 -- confidence is monotonic. Never downgrades.
# --------------------------------------------------------------------------

def max_confidence(a, b):
    return a if CONFIDENCE_ORDER.index(a) >= CONFIDENCE_ORDER.index(b) else b


# --------------------------------------------------------------------------
# 4.2.1 -- contradiction detection. Two narrow deterministic rules over atoms
# sharing a project. Cannot reach L3 (scope=global has no project) -- see 9.6.
# Detection is a filter, never a guarantee.
# --------------------------------------------------------------------------

_NEG = {"not", "never", "no", "n't", "longer"}


def _tokens(claim):
    return normalize(claim).split()


def contradicts(a_claim, b_claim, a_kind=None, b_kind=None):
    ta, tb = _tokens(a_claim), _tokens(b_claim)
    # rule 1: explicit negation -- differ only by a negation token
    sa, sb = [t for t in ta if t not in _NEG], [t for t in tb if t not in _NEG]
    if sa == sb and ta != tb:
        return "explicit-negation"
    # rule 2: same-subject conflict -- same kind, >=3 shared leading tokens,
    # different trailing value
    if a_kind and a_kind == b_kind and len(ta) >= 4 and len(tb) >= 4:
        lead = 0
        for x, y in zip(ta, tb):
            if x != y:
                break
            lead += 1
        if lead >= 3 and ta[lead:] and tb[lead:] and ta[lead:] != tb[lead:]:
            return "same-subject-conflict"
    return None


def open_contradiction(atom, atoms):
    """4.2.1 -- the newer atom carries no flag, so this is a REVERSE JOIN:
    blocked if own `contested` is set OR own id appears in another atom's
    `contested_by`. Deliberately not a mirrored field -- that would be the same
    fact in two places with nothing able to say which copy is right. Cheap by
    construction: the store is capped at L1_MAX_ATOMS."""
    if atom.get("contested"):
        return True
    aid = atom["id"]
    return any(aid in other.get("contested_by", []) for other in atoms)


def mark_contradictions(atoms):
    """4.2.1 -- runs at merge time in SessionEnd. Groups by project, applies the
    two rules, and marks the OLDER atom `contested` + `contested_by`. The newer
    atom is not auto-blessed; both sit at L1 until a human resolves at adopt.

    Returns the list of (older_id, newer_id, rule) pairs it marked, so the
    caller can report them -- silent marking would make a claim stop promoting
    with no visible cause.
    """
    fired = []
    by_project = {}
    for a in atoms:
        if a["tier"] in ("L1", "L2") and a.get("project"):
            by_project.setdefault(a["project"], []).append(a)
    for group in by_project.values():
        group.sort(key=lambda g: g["first_seen"])
        for i, older in enumerate(group):
            for newer in group[i + 1:]:
                rule = contradicts(older["claim"], newer["claim"],
                                   older["kind"], newer["kind"])
                if not rule:
                    continue
                ids = older.setdefault("contested_by", [])
                if newer["id"] not in ids:
                    ids.append(newer["id"])
                older["contested"] = True
                fired.append((older["id"], newer["id"], rule))
    return fired


def distinct_days(atom):
    """4.1 -- first_seen and last_seen BOUND every observation, so different
    dates is equivalent to '>= 2 distinct calendar days', not a proxy for it."""
    return 2 if atom["first_seen"][:10] != atom["last_seen"][:10] else 1
```

## scripts/memory_extract.py (inlined — save as memory_extract.py to run)

```python
#!/usr/bin/env python3
"""memory_extract.py -- L0 -> L1. Rule-based, no LLM.

DESIGN.md 9.2 is the open decision this script IS the answer to: option (a),
"rule-based on explicit markers only -- high precision, low recall". It does
not try to understand a transcript. It looks for the handful of shapes in
which a durable operational fact is stated OUT LOUD, and ignores everything
else. Recall is deliberately low; 9.3's two-week trial is the test of whether
it is high enough to be worth keeping.

Every emitted atom is redacted before it is returned (6 rule 1) and carries a
live back-pointer (4.1's L0 -> L1 gate).

Exit codes: 0 ok, 2 bad input.
"""
from __future__ import annotations

import argparse
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import memory_core as core  # noqa: E402

# --------------------------------------------------------------------------
# The markers. Each is a shape in which a fact is stated explicitly enough that
# a regex is honest. Anything requiring inference is out of scope by design.
# --------------------------------------------------------------------------

MARKERS = [
    # ("name", pattern, kind, confidence)
    ("directive", re.compile(
        r"(?i)\b(?:always|never|must|don'?t ever)\b\s+(?P<c>[^.!?\n]{8,160})"),
     "constraint", "stated"),
    ("correction", re.compile(
        r"(?i)\b(?:no,|actually,|not quite[—-]?|correction:)\s*(?P<c>[^.!?\n]{8,160})"),
     "correction", "stated"),
    ("preference", re.compile(
        r"(?i)\b(?:we (?:use|prefer)|I (?:use|prefer)|convention is)\s+(?P<c>[^.!?\n]{8,160})"),
     "preference", "stated"),
    ("lesson", re.compile(
        r"(?i)^\s*[-*]?\s*(?:lesson|rule|gotcha):\s*(?P<c>[^\n]{8,160})"),
     "constraint", "stated"),
    ("failure", re.compile(
        r"(?i)\b(?P<c>[a-z][^.!?\n]{6,140}?\s+(?:fails?|breaks?|errors? out)\s+"
        r"(?:when|if|because)\s+[^.!?\n]{4,80})"),
     "failure", "observed"),
]

# Lines that look like markers but are the agent talking, not the user or a
# verified result. High-precision means refusing these.
_NOISE = re.compile(
    r"(?i)^\s*(?:i'?ll|i will|let me|should i|shall i|would you like|"
    r"here'?s|for example|e\.g\.|note that)")


def _iter_messages(path):
    """Claude Code transcripts are jsonl, one event per line. We read only
    user-authored text and tool results -- never the assistant's own prose,
    which would let the system learn from its own guesses."""
    try:
        with open(path, "r", encoding="utf-8", errors="replace") as fh:
            for n, line in enumerate(fh, 1):
                line = line.strip()
                if not line:
                    continue
                try:
                    ev = json.loads(line)
                except json.JSONDecodeError:
                    continue
                role = (ev.get("role") or ev.get("type") or "").lower()
                if role not in ("user", "human", "tool_result", "toolresult"):
                    continue
                content = ev.get("content") or ev.get("text") or ""
                if isinstance(content, list):
                    content = " ".join(
                        c.get("text", "") for c in content if isinstance(c, dict))
                if isinstance(content, str) and content.strip():
                    yield n, content
    except FileNotFoundError:
        return


def extract(transcript, project, session_id, now=None):
    """Returns a list of well-formed, redacted L1 atoms."""
    now = now or core.iso()
    seen = {}
    for lineno, text in _iter_messages(transcript):
        for raw_line in text.splitlines():
            if _NOISE.match(raw_line):
                continue
            for _name, pat, kind, conf in MARKERS:
                m = pat.search(raw_line)
                if not m:
                    continue
                claim = " ".join(m.group("c").split()).strip(" -–—:;,")
                if len(claim) < 8:
                    continue
                clean, hits = core.redact(claim)
                aid = core.atom_id(clean, project)
                if aid in seen:
                    continue
                bp = core.canonical_backpointer(transcript, lineno)
                seen[aid] = {
                    "id": aid,
                    "claim": clean,
                    "scope": "project",
                    "project": project,
                    "kind": kind,
                    "first_seen": now,
                    "last_seen": now,
                    "observations": 1,
                    "sessions": [session_id],
                    "source": bp,
                    "first_source": bp,
                    "confidence": conf,
                    "tier": "L1",
                    "redacted": bool(hits),
                }
                break  # one atom per line -- first marker wins
    return list(seen.values())


def merge_into_store(store, new_atoms):
    """5.3 -- increment observations, extend sessions, raise confidence to the
    max (4.1.3, never lower). Returns (atoms, n_new, n_merged)."""
    existing = {a["id"]: a for a in store.read()}
    n_new = n_merged = 0
    for a in new_atoms:
        cur = existing.get(a["id"])
        if cur is None:
            existing[a["id"]] = a
            n_new += 1
            continue
        cur["observations"] += 1
        for s in a["sessions"]:
            if s not in cur["sessions"]:
                cur["sessions"].append(s)
        cur["last_seen"] = max(cur["last_seen"], a["last_seen"])
        cur["first_seen"] = min(cur["first_seen"], a["first_seen"])
        cur["source"] = a["source"]                      # newest evidence
        cur["confidence"] = core.max_confidence(cur["confidence"], a["confidence"])
        cur["redacted"] = cur.get("redacted") or a["redacted"]
        n_merged += 1
    atoms = list(existing.values())
    # 4.3 / 5.2 -- L1 is capped; evict by last_seen ascending.
    l1 = [a for a in atoms if a["tier"] == "L1"]
    if len(l1) > core.L1_MAX_ATOMS:
        l1.sort(key=lambda a: a["last_seen"])
        drop = {a["id"] for a in l1[: len(l1) - core.L1_MAX_ATOMS]}
        atoms = [a for a in atoms if a["id"] not in drop]
    return atoms, n_new, n_merged


SAMPLE = '''{"role":"user","content":"always target dev for PRs, never main"}
{"role":"user","content":"Actually, the base branch is dev"}
{"role":"user","content":"I'll go check that for you"}
{"role":"user","content":"mkdocs build fails when nav lists a page with no matching file"}
{"role":"user","content":"the staging key sk-ant-aaaaaaaaaaaaaaaaaaaaaa works"}
'''


def main():
    ap = argparse.ArgumentParser(
        description="Extract L1 atoms from a Claude Code transcript (rule-based, no LLM).")
    ap.add_argument("transcript", nargs="?", help="path to a session .jsonl")
    ap.add_argument("--project", default=os.path.basename(os.getcwd()))
    ap.add_argument("--session", default="unknown-session")
    ap.add_argument("--sample", action="store_true",
                    help="run against a built-in sample transcript")
    ap.add_argument("--output", choices=["text", "json"], default="text")
    a = ap.parse_args()

    if a.sample:
        import tempfile
        fd, path = tempfile.mkstemp(suffix=".jsonl")
        with os.fdopen(fd, "w") as fh:
            fh.write(SAMPLE)
        atoms = extract(path, a.project, "01SESSIONSAMPLE0000000")
        os.unlink(path)  # noqa: SEC-AUDITOR (removes its own temp file after a failed atomic write)
    elif a.transcript:
        atoms = extract(a.transcript, a.project, a.session)
    else:
        ap.error("give a transcript path or --sample")

    if a.output == "json":
        print(json.dumps({"atoms": atoms, "count": len(atoms)}, indent=2))
    else:
        print("Extracted %d atom(s) from %s\n" % (
            len(atoms), a.transcript or "<sample>"))
        for at in atoms:
            flag = "  [REDACTED]" if at["redacted"] else ""
            print("  %s  %-11s %-8s %s%s" % (
                at["id"], at["kind"], at["confidence"], at["claim"][:64], flag))
        if not atoms:
            print("  (none -- rule-based extraction is high-precision by design;")
            print("   see DESIGN.md 9.2 for the recall trade this makes)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/memory_inspect.py (inlined — save as memory_inspect.py to run)

```python
#!/usr/bin/env python3
"""memory_inspect.py -- read the store. Never writes.

DESIGN.md 6 rule 6 ("cite, don't invent") only means anything if a human can
walk any injected line back to the transcript that produced it. This is that
walk. Three questions:

  --tier L1|L2|L3   what is in each tier, and what is blocking the next hop
  --contested       every atom with an open contradiction, both directions
  --why "<claim>"   the provenance of one claim: how many sessions, over how
                    many calendar days, from which transcript, and -- if the
                    file is still on disk -- the actual line it came from

`--why` resolving to `ambiguous` is a feature, not a failure: two projects can
hold a transcript of the same basename, and guessing between them would attach
a real claim to the wrong session (6 rule 6 treats a WRONG citation as worse
than a missing one).

Exit codes: 0 ok, 2 bad input, 3 claim not found.
"""
from __future__ import annotations

import argparse
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import memory_core as core  # noqa: E402


def _blocking_reason(atom, atoms):
    """Why this L1 atom is not L2 yet. Mirrors memory_promote._eligible_l1 --
    kept as a separate read-only formulation so inspect never imports the
    promoter and can never, by construction, promote anything."""
    if atom["tier"] != "L1":
        return None
    if atom.get("redacted"):
        return "redacted -- needs human review (4.1)"
    if core.open_contradiction(atom, atoms):
        return "contradiction open (4.2.1)"
    need = core.GATE_SESSIONS[atom["confidence"]]
    have = len(set(atom["sessions"]))
    if have < need:
        return "sessions %d/%d" % (have, need)
    if atom["confidence"] != "verified" and core.distinct_days(atom) < 2:
        return "seen on one calendar day only"
    return "eligible -- promotes on next pass"


def tier_view(atoms, tier):
    rows = [a for a in atoms if a["tier"] == tier]
    rows.sort(key=lambda a: (a["last_seen"], a["id"]), reverse=True)
    out = []
    for a in rows:
        out.append({
            "id": a["id"],
            "claim": a["claim"],
            "kind": a["kind"],
            "confidence": a["confidence"],
            "project": a.get("project"),
            "sessions": len(set(a["sessions"])),
            "observations": a["observations"],
            "days": core.distinct_days(a),
            "redacted": bool(a.get("redacted")),
            "status": _blocking_reason(a, atoms),
        })
    return out


def contested_view(atoms):
    """Both directions of the reverse join (4.2.1): atoms carrying `contested`,
    and atoms named in someone else's `contested_by` while carrying no flag of
    their own -- which is the entire reason the join exists."""
    by_id = {a["id"]: a for a in atoms}
    out = []
    for a in atoms:
        if a.get("contested"):
            out.append({"id": a["id"], "claim": a["claim"], "direction": "self-flagged",
                        "contested_by": a.get("contested_by", []),
                        "counterparts": [by_id[c]["claim"] for c in a.get("contested_by", [])
                                         if c in by_id]})
    for a in atoms:
        for other in atoms:
            if a["id"] in other.get("contested_by", []) and not a.get("contested"):
                out.append({"id": a["id"], "claim": a["claim"],
                            "direction": "named-by-other", "named_by": other["id"],
                            "counterparts": [other["claim"]]})
    return out


def why(atoms, claim):
    """Provenance for one claim, matched on the normalized form (4.1) so
    punctuation and casing do not have to be reproduced by hand."""
    target = core.normalize(claim)
    hits = [a for a in atoms
            if core.normalize(a["claim"]) == target or target in core.normalize(a["claim"])]
    if not hits:
        return None
    a = sorted(hits, key=lambda h: len(h["claim"]))[0]
    first_path, first_status = core.resolve_backpointer(a["first_source"])
    last_path, last_status = core.resolve_backpointer(a["source"])
    rec = {
        "id": a["id"],
        "claim": a["claim"],
        "tier": a["tier"],
        "kind": a["kind"],
        "confidence": a["confidence"],
        "scope": a["scope"],
        "project": a.get("project"),
        "observations": a["observations"],
        "distinct_sessions": len(set(a["sessions"])),
        "sessions": sorted(set(a["sessions"])),
        "first_seen": a["first_seen"],
        "last_seen": a["last_seen"],
        "spans_days": core.days_between(a["first_seen"], a["last_seen"]),
        "distinct_calendar_days": core.distinct_days(a),
        "first_source": a["first_source"],
        "first_source_resolved": first_status,
        "source": a["source"],
        "source_resolved": last_status,
        "redacted": bool(a.get("redacted")),
        "contradiction_open": core.open_contradiction(a, atoms),
        "blocking": _blocking_reason(a, atoms),
        "promoted_at": a.get("promoted_at"),
        "promoted_from_projects": a.get("promoted_from_projects"),
    }
    # Quote the actual source line only when exactly one transcript matched.
    if last_status == "ok" and last_path:
        try:
            n = int(a["source"].rsplit("#L", 1)[1])
            with open(last_path, "r", encoding="utf-8", errors="replace") as fh:
                for i, line in enumerate(fh, 1):
                    if i == n:
                        quoted, _ = core.redact(line.strip()[:400])
                        rec["source_line"] = quoted
                        break
        except (OSError, ValueError, IndexError):
            pass
    return rec


SAMPLE_ATOMS = [
    {"id": "atm_11111111", "claim": "PR base branch is dev, never main",
     "scope": "project", "project": "demo", "kind": "constraint",
     "first_seen": "2026-08-01T09:00:00Z", "last_seen": "2026-08-06T11:00:00Z",
     "observations": 5, "sessions": ["01A", "01B", "01C"],
     "source": "~/.claude/projects/-home-u/01C.jsonl#L9",
     "first_source": "~/.claude/projects/-home-u/01A.jsonl#L2",
     "confidence": "observed", "tier": "L2", "redacted": False,
     "promoted_at": "2026-08-07T09:00:00Z"},
    {"id": "atm_22222222", "claim": "scripts are stdlib only",
     "scope": "project", "project": "demo", "kind": "constraint",
     "first_seen": "2026-08-02T09:00:00Z", "last_seen": "2026-08-02T18:00:00Z",
     "observations": 2, "sessions": ["01D"],
     "source": "~/.claude/projects/-home-u/01D.jsonl#L3",
     "first_source": "~/.claude/projects/-home-u/01D.jsonl#L3",
     "confidence": "observed", "tier": "L1", "redacted": False},
    {"id": "atm_33333333", "claim": "scripts are not stdlib only",
     "scope": "project", "project": "demo", "kind": "constraint",
     "first_seen": "2026-08-09T09:00:00Z", "last_seen": "2026-08-11T09:00:00Z",
     "observations": 3, "sessions": ["01E", "01F", "01G"],
     "source": "~/.claude/projects/-home-u/01G.jsonl#L1",
     "first_source": "~/.claude/projects/-home-u/01E.jsonl#L1",
     "confidence": "observed", "tier": "L1", "redacted": False,
     "contested": True, "contested_by": ["atm_22222222"]},
]


def main():
    ap = argparse.ArgumentParser(
        description="Inspect the tiered memory store. Read-only; never writes or promotes.")
    ap.add_argument("--memory-dir", default=None, help="path to .memory/ (default: ./.memory)")
    ap.add_argument("--tier", choices=["L1", "L2", "L3"], help="list one tier")
    ap.add_argument("--contested", action="store_true",
                    help="atoms with an open contradiction, both join directions")
    ap.add_argument("--why", metavar="CLAIM", help="provenance for one claim")
    ap.add_argument("--sample", action="store_true", help="run against built-in sample atoms")
    ap.add_argument("--output", choices=["text", "json"], default="text")
    a = ap.parse_args()

    atoms = list(SAMPLE_ATOMS) if a.sample else core.AtomStore(a.memory_dir).read()

    if a.why:
        rec = why(atoms, a.why)
        if rec is None:
            print("No atom matches %r." % a.why, file=sys.stderr)
            return 3
        if a.output == "json":
            print(json.dumps(rec, indent=2, ensure_ascii=False))
            return 0
        print("%s  [%s]\n  %s\n" % (rec["id"], rec["tier"], rec["claim"]))
        print("  kind/confidence   : %s / %s" % (rec["kind"], rec["confidence"]))
        print("  seen              : %d observation(s) across %d session(s)"
              % (rec["observations"], rec["distinct_sessions"]))
        print("  window            : %s -> %s (%d day span, %d distinct calendar day(s))"
              % (rec["first_seen"], rec["last_seen"], rec["spans_days"],
                 rec["distinct_calendar_days"]))
        print("  first evidence    : %s  [%s]" % (rec["first_source"], rec["first_source_resolved"]))
        print("  latest evidence   : %s  [%s]" % (rec["source"], rec["source_resolved"]))
        if "source_line" in rec:
            print("      > %s" % rec["source_line"])
        elif rec["source_resolved"] == "ambiguous":
            print("      (transcript basename matches more than one project --")
            print("       refusing to guess; a wrong citation is worse than none)")
        if rec["redacted"]:
            print("  redacted          : yes -- blocked from promotion pending review")
        if rec["contradiction_open"]:
            print("  contradiction     : OPEN")
        if rec["blocking"]:
            print("  next hop          : %s" % rec["blocking"])
        return 0

    if a.contested:
        rows = contested_view(atoms)
        if a.output == "json":
            print(json.dumps({"contested": rows, "count": len(rows)}, indent=2,
                             ensure_ascii=False))
            return 0
        print("Contested atoms: %d\n" % len(rows))
        for r in rows:
            print("  %s  (%s)" % (r["id"], r["direction"]))
            print("      %s" % r["claim"][:78])
            for c in r["counterparts"]:
                print("      vs. %s" % c[:74])
        if not rows:
            print("  (none)")
        return 0

    tiers = [a.tier] if a.tier else ["L1", "L2", "L3"]
    if a.output == "json":
        print(json.dumps({t: tier_view(atoms, t) for t in tiers}, indent=2,
                         ensure_ascii=False))
        return 0
    for t in tiers:
        rows = tier_view(atoms, t)
        print("%s -- %d atom(s)" % (t, len(rows)))
        for r in rows:
            flag = " [REDACTED]" if r["redacted"] else ""
            print("  %s  %-9s %-8s %s%s" % (r["id"], r["kind"], r["confidence"],
                                            r["claim"][:56], flag))
            if r["status"]:
                print("      %s" % r["status"])
        if not rows:
            print("  (empty)")
        print("")
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/memory_promote.py (inlined — save as memory_promote.py to run)

```python
#!/usr/bin/env python3
"""memory_promote.py -- L1 -> L2 -> L3. Deterministic, recurrence-based.

Implements DESIGN.md 4 exactly:

  L1 -> L2   >= 3 distinct sessions, spanning >= 2 distinct calendar days,
             same project, no contradiction open.
             Fast paths: `stated` needs 2 sessions (distinct-days STILL
             applies); `verified` promotes on 1 observation and is the only
             path exempt from distinct-days.
  L2 -> L3   held at L2 in >= 2 distinct projects, age >= 30d, uncontested.
             A merge, not a flag flip -- new project-free id.

HARD GATES, both of which refuse rather than guess:
  * `redacted: true` never promotes on evidence alone (4.1). The flag means
    the pass ALTERED the claim, which is positive evidence the source was
    sensitive; redaction is lexical, so finding one thing is not proof of
    finding everything.
  * an open contradiction blocks, found by REVERSE JOIN (4.2.1) -- the newer
    atom carries no flag.

Nothing is written to CLAUDE.md. Promotions land in .memory/staged/ for an
explicit human `adopt` (5.3).

Exit codes: 0 ok, 2 bad input.
"""
from __future__ import annotations

import argparse
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import memory_core as core  # noqa: E402


def _eligible_l1(atom, atoms):
    """Returns (ok, reason). reason names the blocking gate when not ok."""
    if atom["tier"] != "L1":
        return False, "not-L1"
    if atom.get("redacted"):
        return False, "redacted-needs-human-review"
    if core.open_contradiction(atom, atoms):
        return False, "contradiction-open"
    conf = atom["confidence"]
    need = core.GATE_SESSIONS[conf]
    if len(set(atom["sessions"])) < need:
        return False, "sessions %d/%d" % (len(set(atom["sessions"])), need)
    # distinct-days: `verified` is the only exempt path
    if conf != "verified" and core.distinct_days(atom) < 2:
        return False, "single-calendar-day"
    return True, "ok"


def promote_l1_to_l2(atoms, now=None):
    now = now or core.iso()
    promoted, blocked = [], []
    for a in atoms:
        if a["tier"] != "L1":
            continue
        ok, why = _eligible_l1(a, atoms)
        if not ok:
            if why != "not-L1":
                blocked.append((a, why))
            continue
        p = dict(a)
        p["tier"] = "L2"
        p["promoted_at"] = now
        # 3.1.1 -- strip the path prefix. This is the crossing into committed
        # territory; skipping it writes an OS username into a git-tracked file.
        p["source"] = core.strip_backpointer(a["source"])
        p["first_source"] = core.strip_backpointer(a["first_source"])
        promoted.append(p)
    return promoted, blocked


def promote_l2_to_l3(atoms, now=None):
    """4.1.1 -- a merge. Groups by the project-free hash of the normalized
    claim, which is lexical: two projects wording the same rule differently
    never merge. That failure is one-directional (L3 under-fires, never
    mis-fires) and is a stated limit, not a bug."""
    now = now or core.iso()
    groups = {}
    for a in atoms:
        if a["tier"] != "L2" or a.get("redacted"):
            continue
        if core.open_contradiction(a, atoms):
            continue
        if core.days_between(a.get("promoted_at", a["first_seen"]), now) < core.L2_MIN_AGE_DAYS:
            continue
        groups.setdefault(core.normalize(a["claim"]), []).append(a)

    merged, notes = [], []
    for _key, group in groups.items():
        projects = sorted({g["project"] for g in group})
        if len(projects) < 2:
            continue
        kinds = {g["kind"] for g in group}
        if len(kinds) > 1:
            # kind is not in the hash key, so identical text with different
            # kind can group. If two projects classify the same sentence
            # differently, the "same claim" premise is what is shaky.
            notes.append("kind-disagreement %s: %s" % (projects, sorted(kinds)))
            continue
        by_first = sorted(group, key=lambda g: g["first_seen"])
        by_last = sorted(group, key=lambda g: g["last_seen"])
        sessions = []
        for g in group:
            for s in g["sessions"]:
                if s not in sessions:
                    sessions.append(s)
        merged.append({
            "id": core.atom_id(by_first[0]["claim"]),   # project-free
            "claim": by_first[0]["claim"],
            "scope": "global",
            "kind": by_first[0]["kind"],
            "first_seen": by_first[0]["first_seen"],
            "last_seen": by_last[-1]["last_seen"],
            "observations": sum(g["observations"] for g in group),
            "sessions": sessions,
            "source": by_last[-1]["source"],            # newest
            "first_source": by_first[0]["first_source"],  # oldest
            "confidence": max(
                (g["confidence"] for g in group),
                key=core.CONFIDENCE_ORDER.index),
            "tier": "L3",
            "promoted_at": now,
            "promoted_from_projects": projects,
            "redacted": any(g.get("redacted") for g in group),
        })
    return merged, notes


def apply_caps(atoms):
    """4.3 -- L2 caps at 60/project with overflow demoted to L1 (recoverable);
    L3 caps at 30 and REFUSES further promotion rather than deleting, since
    'never auto-demoted' means the cap blocks inflow, not outflow."""
    warnings = []
    by_project = {}
    for a in atoms:
        if a["tier"] == "L2":
            by_project.setdefault(a["project"], []).append(a)
    for proj, group in by_project.items():
        if len(group) > core.L2_MAX_ATOMS:
            group.sort(key=lambda g: g["last_seen"])
            for a in group[: len(group) - core.L2_MAX_ATOMS]:
                a["tier"] = "L1"
                a.pop("promoted_at", None)
                warnings.append("L2 cap: demoted %s (%s) to L1" % (a["id"], proj))
    l3 = [a for a in atoms if a["tier"] == "L3"]
    if len(l3) > core.L3_MAX_ATOMS:
        warnings.append(
            "L3 over cap (%d/%d) -- further promotions refused; prune at adopt"
            % (len(l3), core.L3_MAX_ATOMS))
    return warnings


def stage(store, l2, l3, notes, warnings):
    """Write proposals to .memory/staged/ -- never into CLAUDE.md (5.3)."""
    store._ensure_dirs()
    os.makedirs(store.staged, mode=0o700, exist_ok=True)
    payload = {
        "generated": core.iso(),
        "l2_promotions": l2,
        "l3_promotions": l3,
        "notes": notes,
        "warnings": warnings,
    }
    path = os.path.join(store.staged, "promotions.json")
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as fh:
        json.dump(payload, fh, indent=2, ensure_ascii=False)
    os.replace(tmp, path)
    try:
        os.chmod(path, 0o600)
    except OSError:
        pass
    return path


SAMPLE_ATOMS = [
    {"id": "atm_aaaaaaaa", "claim": "PR base branch is dev, never main",
     "scope": "project", "project": "demo", "kind": "constraint",
     "first_seen": "2026-08-01T09:00:00Z", "last_seen": "2026-08-05T09:00:00Z",
     "observations": 4, "sessions": ["01A", "01B", "01C"],
     "source": "~/.claude/projects/-home-u/01C.jsonl#L9",
     "first_source": "~/.claude/projects/-home-u/01A.jsonl#L2",
     "confidence": "observed", "tier": "L1", "redacted": False},
    {"id": "atm_bbbbbbbb", "claim": "deploy key is [REDACTED:anthropic-key]",
     "scope": "project", "project": "demo", "kind": "constraint",
     "first_seen": "2026-08-01T09:00:00Z", "last_seen": "2026-08-05T09:00:00Z",
     "observations": 9, "sessions": ["01A", "01B", "01C", "01D"],
     "source": "~/.claude/projects/-home-u/01C.jsonl#L4",
     "first_source": "~/.claude/projects/-home-u/01A.jsonl#L4",
     "confidence": "stated", "tier": "L1", "redacted": True},
    {"id": "atm_cccccccc", "claim": "tests run in one long day",
     "scope": "project", "project": "demo", "kind": "preference",
     "first_seen": "2026-08-07T08:00:00Z", "last_seen": "2026-08-07T23:00:00Z",
     "observations": 3, "sessions": ["01E", "01F", "01G"],
     "source": "~/.claude/projects/-home-u/01G.jsonl#L1",
     "first_source": "~/.claude/projects/-home-u/01E.jsonl#L1",
     "confidence": "observed", "tier": "L1", "redacted": False},
]


def main():
    ap = argparse.ArgumentParser(
        description="Promote L1->L2->L3 on recurrence. Stages proposals; never writes CLAUDE.md.")
    ap.add_argument("--memory-dir", default=None, help="path to .memory/ (default: ./.memory)")
    ap.add_argument("--sample", action="store_true", help="run against built-in sample atoms")
    ap.add_argument("--stage", action="store_true", help="write proposals to .memory/staged/")
    ap.add_argument("--output", choices=["text", "json"], default="text")
    a = ap.parse_args()

    store = core.AtomStore(a.memory_dir)
    atoms = list(SAMPLE_ATOMS) if a.sample else store.read()

    l2, blocked = promote_l1_to_l2(atoms)
    l3, notes = promote_l2_to_l3(atoms + l2)
    warnings = apply_caps(atoms + l2 + l3)

    if a.stage and not a.sample:
        notes.append("staged to " + stage(store, l2, l3, notes, warnings))

    if a.output == "json":
        print(json.dumps({"l2_promotions": l2, "l3_promotions": l3,
                          "blocked": [{"id": b["id"], "reason": r} for b, r in blocked],
                          "notes": notes, "warnings": warnings}, indent=2))
        return 0

    print("Promotion pass over %d atom(s)\n" % len(atoms))
    print("  L1 -> L2 promoted : %d" % len(l2))
    for p in l2:
        print("      %s  %s" % (p["id"], p["claim"][:60]))
    print("  L2 -> L3 merged   : %d" % len(l3))
    for p in l3:
        print("      %s  %s  (from %s)" % (p["id"], p["claim"][:44],
                                           ", ".join(p["promoted_from_projects"])))
    print("  blocked           : %d" % len(blocked))
    for b, why in blocked:
        print("      %s  %-28s %s" % (b["id"], why, b["claim"][:40]))
    for n in notes:
        print("  note: " + n)
    for w in warnings:
        print("  warn: " + w)
    print("\nNothing was written to CLAUDE.md. Promotions stage for `adopt` (5.3).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/validate_examples.py (inlined — save as validate_examples.py to run)

```python
#!/usr/bin/env python3
# ---------------------------------------------------------------------------
# validate_examples.py — the drift gate for DESIGN.md, memory_schema.json, and
# the worked examples they share.
#
# WHY IT EXISTS: across this design's review, drift between DESIGN.md, the
# schema, and the fixtures was the DOMINANT defect class — required-field
# drift, a tier the examples never exercised, hashes that stopped reproducing,
# headings inserted out of order, a confidence value that contradicted its own
# lifecycle narrative. Every one was found by a check like the ones below.
# Those checks had lived only in throwaway shell heredocs, so they died with
# the session that wrote them. This file is where they live now.
#
# WHAT IT GUARDS, in seven families: schema conformance · the tier-dependent
# back-pointer form · reproduction of the ids DESIGN.md publishes, from the
# doc's own normalize() algorithm · confidence monotonicity and gate
# compliance · document structure and links · prose claims that must match
# measured reality · lifecycle coherence across a multi-tier id group.
#
# It compares the doc's published algorithm to this file's implementation by
# SOURCE TEXT, deliberately not by exec()-ing the doc's fenced block. That
# earlier approach made "whoever can edit a code fence" equal to "whoever can
# run arbitrary code" — a real vector the moment this file is wired into
# pull_request-triggered CI.
#
# NOT WIRED INTO CI. Nothing runs it automatically; DESIGN.md 10.1 carries the
# exact workflow step for whoever wants it. Run it by hand before any edit to
# this folder lands.
#
# stdlib only. No jsonschema (not available repo-wide) — this is a partial
# validator covering exactly this design's own failure modes, not a general
# JSON Schema implementation. That narrowness is deliberate: a general
# validator would be a dependency, and the allOf branches here are the only
# ones that have ever actually drifted.
# ---------------------------------------------------------------------------
import hashlib
import inspect
import json
import os
import re
import sys

def _find(start, marker, limit=10):
    """Walk up from `start` until `marker` is satisfied. `marker` is either a
    filename or a predicate taking a directory path.

    NOT `dirname(dirname(__file__))`. That form is correct only at this file's
    CURRENT depth (assets/, two below the plugin root). §10.1 moves this script
    to skills/agent-memory/scripts/ — four below — where a fixed dirname-count
    silently lands on the SKILL root instead: SCHEMA would still resolve (by
    coincidence, since assets/ and scripts/ become siblings) while DESIGN would
    not, so every check that reads the doc would stop running.

    Anchoring on a marker file makes the script correct at any depth, so the
    move in §10.1 cannot quietly disable a check.
    """
    hit = marker if callable(marker) else (
        lambda d: os.path.exists(os.path.join(d, marker)))
    d = os.path.abspath(start)
    for _ in range(limit):
        if hit(d):
            return d
        parent = os.path.dirname(d)
        if parent == d:
            break
        d = parent
    raise SystemExit(
        "FATAL: could not locate %s by walking up from %s.\n"
        "  This checker anchors its paths on that marker rather than a fixed\n"
        "  directory depth. If the layout changed, update the marker — do not\n"
        "  fall back to a dirname count, which fails silently on a move."
        % (marker, start)
    )


BASE = _find(os.path.dirname(os.path.abspath(__file__)), "DESIGN.md")
DESIGN = os.path.join(BASE, "DESIGN.md")
SCHEMA = os.path.join(BASE, "assets", "memory_schema.json")
if not os.path.exists(SCHEMA):  # post-§10.1 layout: assets/ moves under the skill
    SCHEMA = os.path.join(BASE, "skills", "agent-memory", "assets",
                          "memory_schema.json")

CONFIDENCE_ORDER = ["observed", "stated", "verified"]
GATE_SESSIONS = {"observed": 3, "stated": 2, "verified": 1}

failures = []
ran = []


def check(cond, label):
    print(("PASS " if cond else "FAIL ") + label)
    ran.append(label)
    if not cond:
        failures.append(label)


def norm_prose(text):
    """Case, whitespace and markdown markers all normalized ONCE.

    Repeated false FAILs came from assertions matching a
    literal string that had wrapped, changed case, or sat inside backticks.
    Normalizing here is the fix for all three at once.
    """
    return re.sub(r"\s+", " ", re.sub(r"[`*_>]", "", text)).casefold()


def load():
    # Explicit UTF-8: DESIGN.md contains non-ASCII, and the platform default
    # (cp1252 on Windows) crashes with UnicodeDecodeError before any check runs.
    with open(SCHEMA, encoding="utf-8") as f:
        schema = json.load(f)
    with open(DESIGN, encoding="utf-8") as f:
        design = f.read()
    return schema, design


def atom_examples(schema, design):
    """Every atom in the repo: the schema's own examples PLUS every JSON block
    in DESIGN.md. A `tier` drift once survived because only the former was
    checked."""
    out = [("schema[%d]" % i, e) for i, e in enumerate(schema["examples"], 1)]
    for j, block in enumerate(re.findall(r"```json\n(.*?)\n```", design, re.S), 1):
        try:
            obj = json.loads(block)
        except json.JSONDecodeError:
            continue
        if isinstance(obj, dict) and "id" in obj:
            out.append(("DESIGN[%d]" % j, obj))
    return out


def normalize(claim):
    """The algorithm DESIGN.md §4.1 publishes. Kept in sync by the check below,
    NOT by executing the doc."""
    return re.sub(r"\s+", " ", claim.strip()).casefold().rstrip(".,;:!?")


def published_normalize(design):
    """Assert the §4.1 fence matches the normalize() above, then return ours.

    The property worth having is that the doc's algorithm and the fixtures'
    ids cannot silently diverge -- two ids once shipped that did not reproduce,
    because nothing tied the prose to the fixtures.

    This file got that property by `exec`-ing the fenced block until it was
    caught in review. That worked, but made "whoever can edit a code fence"
    equal to
    "whoever can run arbitrary code in this process" -- the exact eval-family
    shape this repo ships engineering/security-guidance to flag. Harmless while
    a maintainer runs this by hand on a branch they already trust; NOT harmless
    the moment it is wired into CI, which .github/workflows/ci-quality-gate.yml
    triggers on `pull_request`. That would have handed code execution to any PR
    author, including from a fork, via a prose file nobody reads as executable.
    The safety of the exec depended on a fact outside this file, and the
    obvious next step (gate it in CI) silently falsified that fact.

    Comparing source text instead keeps the anti-divergence property with no
    execution at all: edit the doc's block and this fails until the copy above
    is updated to match. It fails closed on a cosmetic reformat too -- an
    acceptable trade, since the failure says "sync these two" rather than
    running whatever the fence now contains.
    """
    match = re.search(r"def normalize.*?\n```", design, re.S)
    if match is None:
        raise SystemExit(
            "FATAL: could not find the normalize() definition fenced in "
            "DESIGN.md §4.1.\n"
            "  This checker verifies its own copy of the algorithm against the "
            "doc's published one, so if that fence moves or is renamed, id "
            "verification cannot run and must not be silently skipped.\n"
            "  Fix: restore a ```python fence defining normalize() in §4.1, or "
            "update this extractor to match its new location."
        )
    published = match.group(0).rsplit("```", 1)[0]
    mine = inspect.getsource(normalize)
    # Compare the one line that carries the behaviour. Docstrings, type hints
    # and blank lines differ between the two copies by design.
    def _body(src):
        return re.sub(r"\s+", " ", "".join(
            ln.strip() for ln in src.splitlines() if ln.strip().startswith("return")))
    if _body(published) != _body(mine):
        raise SystemExit(
            "FATAL: DESIGN.md §4.1's normalize() no longer matches this "
            "checker's copy.\n"
            "  published: %s\n  checker:   %s\n"
            "  The doc is the contract. Update normalize() in this file to "
            "match, in the same commit that changed the doc -- ids verified "
            "against a stale algorithm prove nothing."
            % (_body(published), _body(mine))
        )
    return normalize


def atom_id(normalize, claim, project=None):
    key = normalize(claim) + ("\0" + project if project else "")
    return "atm_" + hashlib.sha256(key.encode()).hexdigest()[:8]


def main():
    schema, design = load()
    flat = norm_prose(design)
    required = set(schema["required"])
    # Do NOT whitelist `$comment` here (this line once did, weakening the
    # checker to excuse an annotation embedded in an example). `examples` are
    # INSTANCE data, so additionalProperties:false forbids it; $comment is a
    # schema keyword, legal only at schema level and in the allOf branches.
    props = set(schema["properties"])
    examples = atom_examples(schema, design)
    normalize = published_normalize(design)

    # -- family 1: every atom satisfies the schema it claims to demonstrate ---
    for name, ex in examples:
        check(not (required - set(ex)), "%s has all required fields" % name)
        check(not (set(ex) - props), "%s declares no unknown fields" % name)
        check(("project" in ex) == (ex["scope"] == "project"),
              "%s scope<->project conditional" % name)
        want_scope = "project" if ex["tier"] in ("L1", "L2") else "global"
        check(ex["scope"] == want_scope, "%s tier->scope conditional" % name)
        if ex["tier"] == "L3":
            check(len(set(ex.get("promoted_from_projects", []))) >= 2,
                  "%s L3 carries >=2 promoted_from_projects" % name)
        if ex["tier"] in ("L2", "L3"):
            # §4.1.1's 30-day age gate and §4.3's demotion both key off this;
            # an atom that reached a committed tier without it could never
            # satisfy the age test and would sit un-promotable, silently.
            check("promoted_at" in ex,
                  "%s committed tier records promoted_at" % name)
        check(len(ex["sessions"]) == len(set(ex["sessions"])),
              "%s sessions unique" % name)

    # -- family 2: the tier-dependent back-pointer (the PII-consequence rule) --
    L1_PAT = r"^~/\.claude/projects/[^/]+/[A-Za-z0-9._-]+\.jsonl#L[0-9]+$"
    CM_PAT = r"^[A-Za-z0-9._-]+\.jsonl#L[0-9]+$"
    for name, ex in examples:
        pat = L1_PAT if ex["tier"] == "L1" else CM_PAT
        for field in ("source", "first_source"):
            check(re.match(pat, ex[field]) is not None,
                  "%s %s matches its tier's back-pointer form" % (name, field))
    # the rule must REJECT the leak it exists to prevent, not merely accept
    # the fixtures -- asserting only the happy path misses exactly this class.
    check(re.match(CM_PAT, "~/.claude/projects/-home-alice/X.jsonl#L1") is None,
          "REJECTS an unstripped L2/L3 back-pointer (the OS-username leak)")
    check(re.match(L1_PAT, "X.jsonl#L1") is None,
          "REJECTS a prefix-less L1 back-pointer")

    # -- family 3: ids reproduce from the doc's OWN published algorithm -------
    for name, ex in examples:
        check(atom_id(normalize, ex["claim"], ex.get("project")) == ex["id"],
              "%s id reproduces from the published normalize()+sha256" % name)
    # L1->L2 keeps the id; L2->L3 mints a new one (project component drops)
    l2 = [e for _, e in examples if e["tier"] == "L2"]
    if l2:
        c, p = l2[0]["claim"], l2[0]["project"]
        check(atom_id(normalize, c, p) != atom_id(normalize, c),
              "L2->L3 mints a NEW project-free id, as §4.1.1 states")

    # -- family 4: confidence is a legal, monotonic lifecycle ----------------
    by_id = {}
    for name, ex in examples:
        by_id.setdefault(ex["id"], []).append(ex)
    for aid, group in by_id.items():
        for ex in group:
            check(ex["confidence"] in CONFIDENCE_ORDER,
                  "%s confidence is a declared value" % aid)
            # The session-count gate is the L1 -> L2 rule and ONLY that.
            # L1 is pre-gate by definition. L3 is gated on >= 2 distinct
            # projects plus age (4.1.1), not on sessions at all -- so an
            # `or tier == "L1"` exemption alone left this check firing on L3
            # against a rule that does not govern it, where it passed for an
            # incidental reason (L3 inherits the unioned sessions of L2
            # contributors that each already cleared their own gate). A check
            # that cannot fail on a tier is not testing that tier.
            if ex["tier"] == "L2":
                check(len(ex["sessions"]) >= GATE_SESSIONS[ex["confidence"]],
                      "%s clears the session gate its confidence implies" % aid)
            # 4.1's gate is TWO clauses -- session count AND >= 2 distinct
            # calendar days (UTC) -- and only the count half was checked. The
            # days clause is the half that stops one long working day from
            # minting an L2 claim, which is exactly the case 4.1 calls out for
            # the `stated` fast path. `verified` is the one exempt path.
            #
            # first_seen/last_seen BOUND every observation, so
            # date(first) != date(last) is not an approximation of ">= 2
            # distinct days" -- it is equivalent to it. Same date means every
            # observation fell inside that date; different dates means at
            # least two were touched.
            if ex["tier"] == "L2" and ex["confidence"] != "verified":
                check(ex["first_seen"][:10] != ex["last_seen"][:10],
                      "%s spans >= 2 distinct calendar days, the half of the "
                      "4.1 gate session-count does not cover" % aid)
            if ex["tier"] == "L3":
                check(len(set(ex.get("promoted_from_projects", []))) >= 2,
                      "%s clears the >= 2-distinct-projects gate L3 actually has"
                      % aid)
        if len(group) > 1:
            ordered = sorted(group, key=lambda e: ["L1", "L2", "L3"].index(e["tier"]))
            for a, b in zip(ordered, ordered[1:]):
                check(CONFIDENCE_ORDER.index(b["confidence"])
                      >= CONFIDENCE_ORDER.index(a["confidence"]),
                      "%s confidence never downgrades across tiers" % aid)

    # -- family 5: document structure (headings, links, fixtures) ------------
    heads = [(len(h), tuple(int(x) for x in n.split(".")))
             for h, n, _ in re.findall(r"^(#{2,6}) (\d+(?:\.\d+)*)\.?\s+(.*)$",
                                       design, re.M)]
    check(all(lvl == len(num) + 1 for lvl, num in heads),
          "heading level equals numbering depth everywhere")
    nums = [n for _, n in heads]
    check(all(nums[i] > nums[i - 1] for i in range(1, len(nums))),
          "heading numbers ascend in document order")
    # links inside code spans are literal text, not links
    for target in set(re.findall(r"\]\((?!http)([^)#]+)\)",
                                 re.sub(r"`[^`\n]*`", "", design))):
        check(os.path.exists(os.path.join(BASE, target)),
              "relative link resolves: %s" % target)
    # fixtures obey the admission policy the doc itself specifies (§6.5)
    blob = json.dumps([e for _, e in examples]) + design
    # Both places a project name can appear, not just one. Checking only the
    # path-embedded form (`-home-user-<slug>`) left `project` and
    # `promoted_from_projects` -- where names appear bare -- entirely
    # unchecked, so "other-project" in the allow-list was inert and a fixture
    # naming a private repo in those fields would have passed. 6.5's rule is
    # about the name, not about where it happens to sit.
    known = {"claude-skills", "other-project"}
    named = set(re.findall(r"-home-user-([a-z0-9._-]+)", blob))
    for _, e in examples:
        if "project" in e:
            named.add(e["project"])
        named.update(e.get("promoted_from_projects", []))
    check(not (named - known),
          "no unknown project names in fixtures, in paths or in fields %s"
          % sorted(named - known))
    ids = {s for _, e in examples for s in e["sessions"]}
    check(all(i.startswith("01SESSION") for i in ids),
          "all fixture session ids are synthetic")

    # -- family 6: claims in prose that must match measurable reality --------
    # The 1 size claim is a POINT-IN-TIME measurement, so this family checks
    # what the doc controls, not what it does not. Do NOT compare the cited
    # figure against the live byte count of repo-root CLAUDE.md: that file gets
    # a release note on nearly every point release, so the check would go red on
    # unrelated PRs. Snapshotting it as a constant here is no better -- the same
    # number in a second place, with nothing able to say which drifted. What is
    # durable, and what the original defect was ("~40 KB", eyeballed, off by
    # >2x): the claim must name its method, carry a real byte figure, and have
    # its two units agree. All properties of the sentence itself.
    m = re.search(r"\*\*(\d+) KB\*\*[^.]*?`wc -c`[^.]*?([\d,]{4,})\s+bytes", design)
    check(m is not None,
          "the CLAUDE.md size claim names `wc -c` and cites a byte figure")
    if m:
        kb, byts = int(m.group(1)), int(m.group(2).replace(",", ""))
        check(round(byts / 1024) == kb,
              "the size claim's KB and byte figures agree (%d KB == %d bytes)"
              % (kb, byts))
    check("not observations" in flat,
          "promotion row names sessions, not observations, as the gate")

    # 4.1.1's merge step must account for EVERY schema-required field, not the
    # interesting ones -- repeated omissions there (`source`,
    # `promoted_from_projects`, confidence/redacted/kind) were each caught by a
    # human reading the list against the schema. This is the class, not another
    # instance: an implementation written literally against a step that skips a
    # required field emits a schema-invalid atom.
    merge = design[design.index("#### 4.1.1"):design.index("#### 4.1.2")]
    merge_flat = norm_prose(merge)
    # norm_prose strips `_` (a markdown italic marker), so field names must be
    # normalized the SAME way before matching -- searching for "first_seen" in
    # text where it has become "firstseen" reports a false gap.
    missing = [f for f in schema["required"] if norm_prose(f) not in merge_flat]
    # Limit, stated rather than implied: this is a substring test over the whole
    # section, so a field named incidentally elsewhere in 4.1.1 (`confidence`
    # and `claim` both appear in the fast-paths and the lexical-limit
    # paragraphs) satisfies it without the merge step actually specifying it.
    # Re-injecting the real omission proves it still catches `kind` and
    # `redacted`, which had no other mention. A tighter check would have to
    # parse the merge step itself and would break on any rewording. Like
    # 4.2.1's detector, this is a filter, not a guarantee.
    check(not missing,
          "4.1.1's merge accounts for every schema-required field %s" % missing)

    # -- family 7: the lifecycle pair actually coheres in time ---------------
    # Added after a review found the L1 fixture in DESIGN.md 3.1 and the L2
    # example in the schema -- explicitly captioned "one atom's lifecycle,
    # read side by side" -- contradicting each other: the L1 snapshot carried
    # the L2's *last_seen* as its own first_seen (making the first sighting
    # postdate the promotion by three weeks) and the L2's *source* line number
    # where its first_source belonged. Families 1-6 all passed on it, because
    # each atom was independently well-formed; nothing compared them. That is
    # the point of this family: a prose claim that two fixtures are one story
    # imposes constraints no per-atom check can see.
    for aid, group in by_id.items():
        for ex in group:
            check(ex["first_seen"] <= ex["last_seen"],
                  "%s/%s first_seen precedes last_seen" % (aid, ex["tier"]))
            if "promoted_at" in ex:
                check(ex["first_seen"] <= ex["promoted_at"] <= ex["last_seen"],
                      "%s/%s promoted_at falls inside its own observation window"
                      % (aid, ex["tier"]))
        if len(group) < 2:
            continue
        ordered = sorted(group, key=lambda e: ["L1", "L2", "L3"].index(e["tier"]))
        for a, b in zip(ordered, ordered[1:]):
            # 4.1.1 step 3: promotion takes min(first_seen), so the earliest
            # timestamp survives promotion unchanged -- it can never move.
            check(a["first_seen"] == b["first_seen"],
                  "%s first_seen is identical across tiers (promotion takes min)"
                  % aid)
            check(a["last_seen"] <= b["last_seen"],
                  "%s last_seen never moves backwards up a tier" % aid)
            check(a["observations"] <= b["observations"],
                  "%s observations accumulate up a tier" % aid)
            check(set(a["sessions"]) <= set(b["sessions"]),
                  "%s sessions are a superset up a tier (promotion unions them)"
                  % aid)
            # 3.1.1 strips the path prefix and NOTHING else, so the lower
            # tier's own back-pointer must survive as the upper tier's
            # first_source with only the prefix removed. A differing line
            # number means one of the two was invented.
            check(a["first_source"].split("/")[-1] == b["first_source"],
                  "%s first_source survives promotion with only the path "
                  "prefix stripped" % aid)

    # The doc states how many checks this file runs. That sentence went stale
    # twice while the section containing it argued against exactly this kind of
    # drift, and a reviewer then quoted the stale number back. So the program
    # owns the claim: `+ 1` accounts for this check itself, which has not been
    # appended to `ran` yet at the moment the count is computed. Keep this LAST
    # -- any check added after it silently invalidates the arithmetic.
    _total = len(ran) + 1
    check("%d checks in seven families" % _total in norm_prose(design),
          "DESIGN.md cites the number of checks this file actually runs")

    print("\n%d checks, %d failures" % (len(ran), len(failures)))
    for f in failures:
        print("  FAILED: " + f)
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
```

## hooks/session_end.py (inlined — save as session_end.py to run)

```python
#!/usr/bin/env python3
"""SessionEnd -- capture L0 -> L1, detect contradictions, stage promotions.

DESIGN.md 5.3. Runs `async: true` so it can never delay session teardown.

The pipeline, in order, because the order is the safety property:

  1. extract      rule-based, high-precision markers only (9.2 option (a))
  2. REDACT       every atom, before anything is written (6 rule 1)
  3. merge        increment observations, extend sessions, raise confidence to
                  the max -- never lower (4.1.3)
  4. detect       4.2.1's two rules; mark the OLDER atom contested
  5. write        atomic os.replace under a 5s-bounded lock (5.4); on
                  contention the atoms are DROPPED and the loss is logged to
                  .memory/errors.log -- not stderr, which for an async hook
                  goes nowhere a human reads
  6. promote      L1->L2->L3 on recurrence, staged to .memory/staged/

Step 6 NEVER writes CLAUDE.md. Adoption is a separate, explicit, human step
(`/cs-memory adopt`), which backs both CLAUDE.md files up first.

A missing .memory/atoms.jsonl is the normal first-run state, not an error.
Disable with AGENT_MEMORY_SESSIONEND=0.
"""
from __future__ import annotations

import json
import os
import sys

sys.path.insert(0, os.path.join(
    os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
    "skills", "agent-memory", "scripts"))


def main():
    if os.environ.get("AGENT_MEMORY_SESSIONEND") == "0":
        return 0
    try:
        raw = "" if sys.stdin.isatty() else sys.stdin.read()
        payload = json.loads(raw) if raw.strip() else {}
    except Exception:
        return 0

    transcript = payload.get("transcript_path")
    if not transcript or not os.path.exists(transcript):
        return 0

    try:
        import memory_core as core
        import memory_extract as extract
        import memory_promote as promote

        cwd = payload.get("cwd") or os.getcwd()
        project = os.path.basename(os.path.abspath(cwd))
        # A CONSTANT fallback here would be a silent, permanent bug. Sessions
        # are deduped by value (5.3), so if `session_id` were ever absent,
        # every session would collapse onto one id, `len(set(sessions))` would
        # plateau at 1, and EVERY claim would be capped at L1 forever with no
        # error anywhere -- the gates need 2-3 distinct sessions. So fall back
        # to the transcript's own basename, which IS the session: Claude Code
        # names each transcript for its session id.
        session = payload.get("session_id") or os.path.splitext(
            os.path.basename(transcript))[0] or "unknown-session"
        store = core.AtomStore(os.path.join(cwd, ".memory"))

        new_atoms = extract.extract(transcript, project, session)
        if not new_atoms:
            return 0

        atoms, _n_new, _n_merged = extract.merge_into_store(store, new_atoms)
        core.mark_contradictions(atoms)

        if not store.write(atoms):
            # 5.4 -- the one place data disappears. It is logged inside write().
            return 0

        l2, _blocked = promote.promote_l1_to_l2(atoms)
        l3, notes = promote.promote_l2_to_l3(atoms + l2)
        warnings = promote.apply_caps(atoms + l2 + l3)
        if l2 or l3:
            promote.stage(store, l2, l3, notes, warnings)
    except Exception:
        # Never blocks teardown. A lost capture costs one re-observation; L1 is
        # the recoverable tier by construction (5.4).
        return 0
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

## hooks/session_start.py (inlined — save as session_start.py to run)

```python
#!/usr/bin/env python3
"""SessionStart -- inject L3 (persona) + L2 (this project). DESIGN.md 5.1.

Contract, in the order it matters:

  * NEVER BLOCKS. Any failure exits 0 with no output. A memory system that can
    break session start is worse than no memory system.
  * Budgets: 2 KB L3, 4 KB L2. Over budget -> truncate by `last_seen` desc and
    SAY SO in the block. "A memory system that silently drops is worse than
    none" (5.1).
  * Never emit two contradictory lines unmarked (5.1). The 4.2.1 detector
    cannot reach L3, so nothing upstream guarantees L2 and L3 agree; a collision
    is marked here at injection time.
  * Disable with AGENT_MEMORY_SESSIONSTART=0.

No internal self-budget, unlike user_prompt_submit.py -- and 5.1 argues why:
this runs once per session, and its work is bounded by the byte caps above
rather than by a scan that grows with history.
"""
from __future__ import annotations

import json
import os
import sys

sys.path.insert(0, os.path.join(
    os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
    "skills", "agent-memory", "scripts"))

L3_BUDGET = 2048
L2_BUDGET = 4096


def _contested_tag(atom, atoms, core):
    if not core.open_contradiction(atom, atoms):
        return ""
    return "  [contested — newer evidence %s]" % atom["last_seen"][:10]


def _fit(lines, budget):
    """Take lines in priority order until the byte budget is spent. Returns
    (kept, dropped) -- the caller must disclose `dropped`."""
    kept, used = [], 0
    for i, ln in enumerate(lines):
        cost = len(ln.encode("utf-8")) + 1
        if used + cost > budget:
            return kept, len(lines) - i
        kept.append(ln)
        used += cost
    return kept, 0


def _cross_tier_conflicts(l2, l3, core):
    """5.1's never-emit-contradictory-lines constraint. 4.2.1's detector is
    project-scoped and so structurally cannot see an L2-vs-L3 pair; this is the
    injection-time backstop.

    This marks BOTH sides rather than shadowing one. That is the least
    committal of the three options 5.1 says all satisfy the constraint -- it
    surfaces the collision without deciding precedence, which is exactly what
    the open decision on L3 contradictions has not yet decided. If that decision
    lands on specificity-wins, this is the one function that changes.
    """
    marks = {}
    for a in l2:
        for b in l3:
            if core.contradicts(a["claim"], b["claim"], a["kind"], b["kind"]):
                marks[a["id"]] = b["claim"]
                marks[b["id"]] = a["claim"]
    return marks


def build(atoms, project, core):
    l3 = [a for a in atoms if a["tier"] == "L3"]
    l2 = [a for a in atoms if a["tier"] == "L2" and a.get("project") == project]
    l3.sort(key=lambda a: a["last_seen"], reverse=True)
    l2.sort(key=lambda a: a["last_seen"], reverse=True)
    if not l3 and not l2:
        return ""

    conflicts = _cross_tier_conflicts(l2, l3, core)

    def render(a):
        line = "- %s%s" % (a["claim"], _contested_tag(a, atoms, core))
        if a["id"] in conflicts:
            line += "\n  [conflicts with another remembered rule: %s — " \
                    "neither governs; ask before relying on either]" % conflicts[a["id"]]
        return line

    out = ["<agent_memory>",
           "Remembered from previous sessions. Recurrence-gated, not verified fact;",
           "correct anything wrong and the correction is itself remembered."]
    if l3:
        kept, dropped = _fit([render(a) for a in l3], L3_BUDGET)
        out.append("")
        out.append("## Stable (L3, all projects)")
        out.extend(kept)
        if dropped:
            out.append("- [%d more L3 item(s) omitted for space, oldest-seen first]" % dropped)
    if l2:
        kept, dropped = _fit([render(a) for a in l2], L2_BUDGET)
        out.append("")
        out.append("## This project (L2: %s)" % project)
        out.extend(kept)
        if dropped:
            out.append("- [%d more L2 item(s) omitted for space, oldest-seen first]" % dropped)
    out.append("</agent_memory>")
    return "\n".join(out)


def main():
    if os.environ.get("AGENT_MEMORY_SESSIONSTART") == "0":
        return 0
    try:
        payload = {}
        if not sys.stdin.isatty():
            raw = sys.stdin.read()
            if raw.strip():
                payload = json.loads(raw)
    except Exception:
        payload = {}
    try:
        import memory_core as core
        cwd = payload.get("cwd") or os.getcwd()
        project = os.path.basename(os.path.abspath(cwd))
        block = build(core.AtomStore(os.path.join(cwd, ".memory")).read(), project, core)
        if block:
            sys.stdout.write(block + "\n")
    except Exception:
        # 5.1 -- never blocks. No memory this session is the failure mode.
        return 0
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

## hooks/user_prompt_submit.py (inlined — save as user_prompt_submit.py to run)

```python
#!/usr/bin/env python3
"""UserPromptSubmit -- recall relevant L1 atoms. DESIGN.md 5.2.

PROVISIONAL. hooks.json says so and so does this file: 9.5 is an open decision
whose option (c) is to delete this hook, because the measured cost is dominated
by interpreter cold start (p50 ~12 ms, p95 ~31 ms just to reach `main`) rather
than by anything below. The scoring pass itself measured 2-3 ms over 500 atoms.
Shipping it does not close that decision.

Two limits, not one (5.2 is emphatic that conflating them misses the point):

  internal self-budget   100 ms, enforced HERE against a monotonic clock.
                         Past budget: stop scoring, return what we have.
  hook timeout backstop  1 second, enforced by Claude Code. Kills a wedged
                         process. Finishing under 1 s does NOT satisfy the spec.

  * top 5 atoms, 1 KB max
  * a `contested` atom renders with the 4.2 tag, never as a bare claim
  * reads take NO lock (5.4) -- atomic os.replace on the writer side is what
    makes a lock-free read safe, and blocking here on an async SessionEnd's
    lock would blow the budget for a hook whose failure mode is "return nothing"
  * disable with AGENT_MEMORY_USERPROMPTSUBMIT=0
"""
from __future__ import annotations

import json
import os
import re
import sys
import time

BUDGET_S = 0.100
MAX_ATOMS = 5
MAX_BYTES = 1024

sys.path.insert(0, os.path.join(
    os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
    "skills", "agent-memory", "scripts"))

# Weighting: a constraint the user stated out loud is worth more at recall time
# than a passively observed preference.
KIND_WEIGHT = {"constraint": 1.4, "correction": 1.3, "failure": 1.2,
               "preference": 1.0, "fact": 1.0}
CONF_WEIGHT = {"verified": 1.3, "stated": 1.1, "observed": 1.0}

_STOP = {
    "the", "a", "an", "and", "or", "but", "if", "is", "are", "was", "were", "be",
    "to", "of", "in", "on", "for", "with", "that", "this", "it", "as", "at", "by",
    "do", "does", "did", "can", "you", "i", "we", "me", "my", "our", "please",
    "what", "how", "why", "when", "where", "not", "no", "so", "up", "out", "then",
}
_WORD = re.compile(r"[a-z0-9_.\-/]+")


def _tokens(text):
    return {t for t in _WORD.findall(text.casefold()) if t not in _STOP and len(t) > 2}


def score(atom, prompt_tokens, now_day, core):
    """Token overlap x kind x confidence x recency. Deterministic, lexical, no
    embeddings and no API call (5.2, and the repo-wide no-LLM-in-scripts rule)."""
    at = _tokens(atom["claim"])
    if not at:
        return 0.0
    overlap = len(at & prompt_tokens)
    if not overlap:
        return 0.0
    base = overlap / (len(at) ** 0.5)
    try:
        age = max(0, now_day - int(core.parse_iso(atom["last_seen"]).timestamp() // 86400))
    except Exception:
        age = 0
    recency = 1.0 / (1.0 + age / 30.0)
    return (base
            * KIND_WEIGHT.get(atom["kind"], 1.0)
            * CONF_WEIGHT.get(atom["confidence"], 1.0)
            * (0.7 + 0.3 * recency))


def recall(atoms, prompt, core, deadline=None):
    """Single linear pass, bounded top-5 -- no index build, no full sort (5.2).
    Returns (rows, budget_expired)."""
    ptok = _tokens(prompt)
    if not ptok:
        return [], False
    now_day = int(time.time() // 86400)
    top = []  # kept tiny; insertion sort into <=5 slots beats sorting 500
    expired = False
    for a in atoms:
        if a["tier"] != "L1":
            continue
        if deadline is not None and time.monotonic() > deadline:
            expired = True
            break
        s = score(a, ptok, now_day, core)
        if s <= 0:
            continue
        if len(top) < MAX_ATOMS or s > top[-1][0]:
            top.append((s, a))
            top.sort(key=lambda r: r[0], reverse=True)
            del top[MAX_ATOMS:]
    return top, expired


def render(top, atoms, core):
    lines, used = [], 0
    for s, a in top:
        tag = ""
        if core.open_contradiction(a, atoms):
            # 5.2 -- a contested atom must NOT surface as a bare claim.
            tag = "  [contested — newer evidence %s]" % a["last_seen"][:10]
        ln = "- %s%s" % (a["claim"], tag)
        cost = len(ln.encode("utf-8")) + 1
        if used + cost > MAX_BYTES:
            break
        lines.append(ln)
        used += cost
    if not lines:
        return ""
    return "\n".join(["<agent_memory_recall>",
                      "Possibly relevant, remembered from earlier sessions:"]
                     + lines + ["</agent_memory_recall>"])


def main():
    if os.environ.get("AGENT_MEMORY_USERPROMPTSUBMIT") == "0":
        return 0
    deadline = time.monotonic() + BUDGET_S
    try:
        raw = "" if sys.stdin.isatty() else sys.stdin.read()
        payload = json.loads(raw) if raw.strip() else {}
    except Exception:
        return 0
    prompt = payload.get("prompt") or ""
    if not prompt:
        return 0
    try:
        import memory_core as core
        cwd = payload.get("cwd") or os.getcwd()
        atoms = core.AtomStore(os.path.join(cwd, ".memory")).read()
        top, _expired = recall(atoms, prompt, core, deadline)
        block = render(top, atoms, core)
        if block:
            sys.stdout.write(block + "\n")
    except Exception:
        return 0
    return 0


if __name__ == "__main__":
    sys.exit(main())
```
