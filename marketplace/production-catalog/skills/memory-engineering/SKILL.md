---
name: memory-engineering
description: "Use before adding memory to an agent or when a memory store keeps growing (long context vs RAG vs graph vs agentic memory, what to expire). Prices the design with memory_cost_profiler.py and refuses one without a forgetting policy via forgetting_policy_linter.py."
argument-hint: "[optional: path to a memory dir, design spec JSON, or a question]"
license: MIT
metadata:
  version: 1.0.0
  build_pattern: "Four-lens synthesis (Stanford / Microsoft / Anthropic / Nvidia) + 4 deterministic stdlib scripts, with a blocking forgetting gate"
  distinct_from: "llm-wiki (maintains one specific markdown vault; this audits and prices any memory system); skillopt-sleep (runs a nightly consolidation loop; this decides whether that loop's output is worth keeping); agent-harness (bounds a task loop; this bounds a store)"
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `references/forgetting_policy_design.md`
- `references/memory_control_and_governance.md`
- `references/memory_cost_canon.md`
- `references/what_to_keep.md`
- `assets/forgetting_policy_template.md`
- `assets/memory_design_spec.example.json`
- `assets/memory_engineer_worksheet.md`
- `scripts/forgetting_policy_linter.py`
- `scripts/memory_architecture_picker.py`
- `scripts/memory_cost_profiler.py`
- `scripts/memory_density_auditor.py`

Save the scripts together in one folder before running them.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.



References to other skills (paths starting with `../` or naming another skill) are left as written; they resolve to that skill's own staged file in the catalog.


# Memory Engineering — engineer the forgetting, not just the remembering

> **Portability:** 4 stdlib scripts, no APIs/LLM calls/network. They measure and gate; you decide.

## What this does

Anyone can give an agent memory: vector store, pipe in the history, retrieve
top-k. That works until the history outgrows the context window, the write path
costs more than every query it serves, and the store fills with stale state
nobody removes. Memory is not a bucket — it is a system with a metabolism.

**The shift:** a storer optimizes what a system remembers; a memory engineer
optimizes what it forgets. The problem was never that an agent forgets — it is
that it never forgets *on purpose*.

## The four lenses

| Lens | Question | The finding that hurts |
|---|---|---|
| **Stanford** | What does remembering cost? | Construction energy exceeds total query energy across 300 queries. The tuned half is the smaller half. |
| **Microsoft** | What is worth keeping? | More raw memory can make an agent *worse*. Keep facts and skills; drop the events. |
| **Anthropic** | Who controls what it keeps? | A wrong memory does not fail once — it persists into every future session that reads it. |
| **Nvidia** | Where does it hit hardware? | It is all KV cache in HBM. Construction is prefill-heavy and stalls the query a user is waiting on. |

## Workflow

```bash
# 1 - Price it first. Never quote a quality number without a cost number.
python3 the `scripts/memory_cost_profiler.py` section below --print-sample-spec > workload.json
python3 the `scripts/memory_cost_profiler.py` section below --spec workload.json
# 2 - Pick which cost to pay. No "best" verdict; on a tie it asks, exit 2.
python3 the `scripts/memory_architecture_picker.py` section below --constraints workload.json
# 3 - Audit what the store actually holds (skip if greenfield).
python3 the `scripts/memory_density_auditor.py` section below --dir ~/.claude/memory
# 4 - Gate on forgetting. Exit 4 is a stop, not a suggestion.
python3 the `scripts/forgetting_policy_linter.py` section below --policy design.json
# 5 - No command. Prove each pass by hand before scheduling it.
```

Step 1 reports the construction/query split, **cost per correct answer**, and
amortization — if construction dominates, cut construction tokens *before*
touching retrieval. Step 2 names the cost the winning family makes you pay.
Step 3 classifies records FACT / SKILL / LOG / PROSE (`LOG-HEAVY` = archiving
events; `PROSE-HEAVY` = docs, not memory).

Step 4 is the gate: **F1** (explicit forgetting rule) and **F4** (contradictions
surfaced, never auto-merged) are blocking. Retrofitting forgetting onto two
years of records is a migration nobody does; auto-merging disagreeing memories
destroys the evidence the conflict existed.

Step 5 has no script — prove each pass by hand, then automate. Run it once
against real history and ask whether it changed a decision. If not, scheduling
it only makes noise. Ship order: `forgetting_policy_design.md` §7.

## Hard rules

1. **Never quote accuracy without cost per correct answer.**
2. **Never return a "best" memory system** — name the cost the choice makes you pay.
3. **Never auto-merge contradictions.** The system surfaces; the human decides.
4. **Never call a design done without a forgetting rule.** No evaluated system provides one by default.
5. **Never schedule a pass not yet run by hand.**
6. **Report findings as findings.** A non-zero exit is a result to surface, not an error to swallow.
7. **Attribute every number** with its confidence level. Vendor customer figures are testimonials, not benchmarks.

## Scripts

| Script | Role | Exit codes |
|---|---|---|
| the `scripts/memory_cost_profiler.py` section below | Construction vs query split, cost per correct answer, amortization, co-location warning | 0 · 2 finding · 3 bad input |
| the `scripts/memory_architecture_picker.py` section below | Scores 4 families, disqualifies, names the cost, refuses to pick on a tie | 0 · 2 ambiguous · 3 bad input · 4 none viable |
| the `scripts/memory_density_auditor.py` section below | FACT/SKILL/LOG/PROSE, duplicates, staleness, density (`--dir` or `--jsonl`) | 0 dense · 2 finding · 3 bad input |
| the `scripts/forgetting_policy_linter.py` section below | The gate: 8 checks, F1 and F4 blocking | 0 PASS · 2 CONDITIONAL · 4 FAIL |

All support `--output json` and `--sample` (no input file needed).

## References and assets

- the `references/memory_cost_canon.md` section below — construction dominance, energy per correct answer, the four families, ten recommendations (7 sources)
- the `references/what_to_keep.md` section below — PlugMem and MEMENTO: facts over logs, density over volume (7 sources)
- the `references/memory_control_and_governance.md` section below — memory as files, scope/audit/rollback, poisoning, reading vendor numbers (7 sources)
- the `references/forgetting_policy_design.md` section below — forgetting mechanisms, contradiction discipline, KV cache, ship order (7 sources)
- the `assets/memory_engineer_worksheet.md` section below — seven forcing questions with recommended answers + citations; walk one at a time
- the `assets/memory_design_spec.example.json` section below — one file covering every script's input
- the `assets/forgetting_policy_template.md` section below — fillable policy covering F1–F8

## Provenance

Framing from *"How to be a Memory Engineer"* by [@N01ennn](https://x.com/N01ennn/status/2083971749079581120); every
number is cited to a primary source instead, and two paraphrases are corrected — `memory_cost_canon.md` §2, `memory_control_and_governance.md` §4.

## references/forgetting_policy_design.md (inlined)

# Forgetting Policy Design — and where memory hits the hardware

> The keystone, plus the Nvidia lens: *how do you forget on purpose, and where
> does all of it land on the GPU?*

---

## 1. Why forgetting must be designed before the store grows

The single most consequential finding for anyone shipping agent memory:

> "None of the evaluated systems prune or forget by default, so footprint grows
> monotonically under default behavior."
> — Omri et al., arXiv:2606.06448 (confidence: **high**)

Read that as an engineering instruction: **if you did not build forgetting, you
do not have it.** Not from your vector database, not from your memory
framework, not from your agent SDK.

And the cost of retrofitting is asymmetric. Adding a forgetting policy to an
empty store is a config decision. Adding one to a store with two years of
accumulated records is a data-migration project with a judgment call attached to
every record — which is why it never happens, and why the store keeps growing.

**Slope beats baseline.** The paper's recommendation 9 is to evaluate both
baseline footprint *and* cost growth slope. A store that starts at 2 GB and
grows 1%/month is healthier than one starting at 200 MB and growing 40%/month.
Agentic systems (Paradigm IV) compound worst, because the store itself becomes
input to the next construction pass.

## 2. The four forgetting mechanisms

Pick at least one. They compose.

| Mechanism | Rule | Best when | Failure mode |
|---|---|---|---|
| **TTL** | Expire after N days | Facts with a natural shelf life (prices, staffing, config) | Deletes a still-true fact nobody restated |
| **Capacity bound** | Cap records/bytes, evict by policy | Hard budget, predictable cost | Eviction order becomes the real policy — LRU evicts rare-but-critical facts |
| **Relevance decay** | Score decays unless retrieved; expire below threshold | Retrieval frequency correlates with value | Self-reinforcing: never-retrieved-because-never-surfaced records die |
| **Consolidation** | Merge N related records into one denser record | Many thin records on one topic | Lossy merges destroy the distinctions that mattered |

**On eviction order.** If you use a capacity bound, the eviction policy *is*
your forgetting policy — "LRU" is a real design decision, not a default. Recency
is a poor proxy for value in memory systems: the fact you look up once a year is
often the one you cannot reconstruct.

## 3. Never auto-merge contradictions

This is check **F4** in the linter, and it is blocking.

When two stored memories disagree, the tempting resolutions are all wrong:

- **`newest_wins`** — assumes recency implies correctness. Often it means the
  newest session was confused.
- **`auto_merge`** — produces a record that says something neither source said.
- **`overwrite` / `last_write_wins`** — the storage layer's default, chosen by
  nobody, silently destroying the evidence that a conflict existed.

**Two memories that disagree may both have been true in different contexts.**
"Deploys go through Jenkins" and "deploys go through GitHub Actions" are not a
contradiction to resolve — they are a migration to record, and the interesting
information is *when it changed and why*.

The rule: **the system surfaces, the human decides.** Surface both versions with
their sources and timestamps. A contradiction is a signal that your model of the
world is out of date, which is exactly the signal you do not want auto-resolved.

## 4. Where all of this lands on the hardware

Strip away the algorithms and every memory decision becomes a GPU decision.

**Keeping full history in context is quadratic, not merely slow.** Attention
cost grows with the square of sequence length, so doubling retained history
roughly quadruples the attention work.

**Prefix caching saves you within a session and collapses across sessions.**
The KV cache that makes turn 40 cheap in one conversation does not carry to
tomorrow's conversation. Inter-session memory is precisely the case where the
cache does not help — which is why "just keep it in context" degrades from a
cost problem into a feasibility problem at session boundaries.

**The scarce resource is KV cache in high-bandwidth memory.** A memory engineer
should be able to state their system in these units: HBM bandwidth, GPU
utilization, tokens/second, and KV slots freed. Under every clever retrieval
scheme, the real currency is cache.

MEMENTO makes the connection concrete: compressing reasoning blocks into
summaries cut peak KV cache ~2.5× and improved vLLM throughput ~1.75×
(arXiv:2604.09852, confidence: **high**). Forgetting *is* a throughput
optimization.

## 5. Construction is a background job

Construction is almost pure prefill — long reads in, short writes out — so it
behaves like a background indexing job, not like a user request.

**Co-locate it with live queries and a large write will stall the scheduler
exactly when a user query arrives.** Prefill saturates the GPU; a query that
lands behind a big construction batch waits for it.

The controls, per the paper's recommendations 3, 6, 8 and 10:

1. **Rate-limit** construction with admission control.
2. **Batch** writes rather than constructing per-session inline.
3. **Defer** construction off the latency-sensitive path entirely.
4. **Cap** LLM-bounded retrieval loops — worst-case latency is a selection
   criterion, and agentic systems have no natural bound without one.

`memory_cost_profiler.py` flags `CONSTRUCTION_COLOCATED` for exactly this.

## 6. Prove each pass by hand before you schedule it

Before automating any memory pass — extraction, consolidation, contradiction
detection, expiry — run it once, by hand, against your real history.

Ask of the output: **did this change a decision?** If yes, it earns a schedule.
If no, scheduling it just generates noise you will learn to ignore.

**A memory system run against three notes will hallucinate connections that are
not there.** Sparse input produces confident spurious structure, and the
experience of being wrong early trains you to distrust the system permanently.
Let the store fill with real material first.

## 7. Ship order

The sequence matters, because each step's output is the next step's input:

1. **Build the write path first** — storing facts and skills, not logs — and let
   it fill for a few weeks so there is real material to work with.
2. **Add contradiction detection by hand**, a few times. Schedule it only if the
   collisions surprise you.
3. **Add the forgetting and maintenance policy before volume climbs.** This is
   the step that is easy now and impossible later.
4. **Tune the hardware layer last**, once volume is real: batch construction,
   cap retrieval, watch the KV cache.

Do not schedule everything on day one. Get one manual run reliable, wrap it,
then automate it.

## 8. The eight checks

What `forgetting_policy_linter.py` enforces:

| ID | Check | Blocking |
|---|---|---|
| F1 | Explicit forgetting rule (TTL, capacity, or decay) | **Yes** |
| F2 | Dedup at write time | No |
| F3 | Consolidation / compaction | No |
| F4 | Contradictions surfaced, never auto-merged | **Yes** |
| F5 | Read scope and write scope both named | No |
| F6 | Audit trail (timestamp + source attribution) | No |
| F7 | Rollback and delete path | No |
| F8 | Growth-slope monitoring | No |

F1 and F2–F8 come from the Stanford recommendations and the Anthropic control
surface. F4 is blocking because it is the one failure that silently destroys
information rather than merely accumulating it.

---

## Sources

1. Omri, Y. et al. — *Agent Memory: Characterization and System Implications of
   Stateful Long-Horizon Workloads*, arXiv:2606.06448.
   <https://arxiv.org/abs/2606.06448> — §1, §5, §8.
2. Kontonis, V. et al. — *MEMENTO: Teaching LLMs to Manage Their Own Context*,
   arXiv:2604.09852. <https://arxiv.org/abs/2604.09852> — §4.
3. Kwon, W. et al. — *Efficient Memory Management for Large Language Model
   Serving with PagedAttention* (vLLM), SOSP 2023. KV cache paging and prefix
   reuse mechanics behind §4.
4. Dao, T. et al. — *FlashAttention* (2022) and *FlashAttention-2* (2023). The
   quadratic-attention cost structure referenced in §4.
5. Ebbinghaus, H. — *Über das Gedächtnis* (1885), and Bjork, R. A. & Bjork,
   E. L. — *A New Theory of Disuse* (1992). The retrieval-strength/decay model
   behind relevance decay in §2.
6. Anthropic — *Built-in memory for Claude Managed Agents*.
   <https://claude.com/blog/claude-managed-agents-memory> — §8 controls F5–F7.
7. Denning, P. J. — *The Working Set Model for Program Behavior* (1968), and the
   LRU/LFU cache-eviction literature. Prior art for §2's eviction-order warning.

## Related tools in this skill

- `forgetting_policy_linter.py` — §2, §3, §8
- `memory_cost_profiler.py` — §5

## references/memory_control_and_governance.md (inlined)

# Memory Control and Governance — who controls what it keeps

> The Anthropic lens: *who controls what it keeps?*
>
> Every figure is attributed with a confidence level. The customer metrics in
> §4 are **vendor-published testimonials**, not controlled studies, and are
> labeled as such.

---

## 1. A wrong memory does not fail once

This is the asymmetry that makes memory governance different from ordinary
storage governance:

**A bad retrieval fails one query. A bad memory fails every future session that
reads it.**

An error written into memory is not a transient defect — it is a persistent
one that compounds, propagates into derived records during consolidation, and
is retrieved with the same confidence as a correct one. By the time you notice,
it has been read hundreds of times and possibly rewritten into summaries.

This is why control is not a layer added on top of a memory system. It is a
property the system either has by construction or does not have at all.

## 2. Memory as files — the deliberately boring move

Anthropic's design for Claude Managed Agents mounts memory as **files on a
filesystem**, at `/mnt/memory/` inside the agent's container, so the agent reads
and writes memory with the same bash and code-execution tools it already uses.

> Memory is "a workspace-scoped collection of text documents mounted as a
> directory," relying on "the same bash and code execution capabilities that
> make it effective at agentic tasks."
> — Anthropic, *Built-in memory for Claude Managed Agents*
> (confidence: **high**)

The choice looks unambitious, and that is the argument for it. Files give you,
for free, every property a bespoke store has to reimplement:

| Property | What files give you |
|---|---|
| Inspection | `cat`, `grep`, a text editor |
| Diffing | `diff`, version control |
| Export | copy the directory |
| Selective deletion | `rm` one file |
| Programmatic control | any language's file API |
| Review | a human reads it without a query language |

**The test:** *a store you cannot open and edit is a store you do not control.*
If answering "what does the agent believe about X, and why?" requires writing a
query against an embedding index, you have given up observability to gain
retrieval convenience.

## 3. Scope, audit, rollback

The three controls, as implemented in the Anthropic design (confidence:
**high** — all quoted from vendor documentation):

**Scope.** Access is set per store: `read_only` makes the mount read-only at
the filesystem level; `read_write` allows create, edit, and delete. An org-wide
store is typically read-only while per-user stores are writable — so shared
knowledge cannot be corrupted by one agent's bad session. Multiple agents can
work concurrently against the same store without overwriting each other.

**Audit.** "Each write becomes a session event with a timestamp, source
attribution, and a rollback option." Session events surface in the Console.
This is what makes a wrong memory traceable to the session that wrote it —
without attribution, you can detect a bad fact but not find its origin, which
means you cannot stop it recurring.

**Rollback.** Earlier versions can be restored, and content can be redacted
from history. Note the second half: *redaction from history* is a distinct
capability from *restoring a prior version*, and regimes like GDPR's right to
erasure require the former.

These map to checks **F5** (scope), **F6** (audit trail), and **F7** (rollback)
in `forgetting_policy_linter.py`.

## 4. Reported outcomes — read the label

Vendor-published customer testimonials accompanying the Anthropic memory
launch:

| Source | Reported result |
|---|---|
| Rakuten (Yusuke Kaji, GM AI for Business) | "97% fewer first-pass errors" at "27% lower cost and 34% lower latency" |
| Wisedocs (Denys Linkov, Head of ML) | Memory use "sped verification up 30%" |

**Confidence: low-to-moderate, and the reason matters.** These are named,
attributable, on-the-record customer statements — which is better than an
anonymous benchmark — but they are:

- **not controlled experiments** (no stated baseline methodology, no control arm);
- **selected for publication** by the vendor;
- **not isolated to memory** (a team that adds memory usually changes other
  things at the same time).

⚠️ A widely-shared summary of this material presents the 97% figure as though it
were a general property of building memory this way — "teams building this way
cut first-pass errors by 97 percent." That overstates it. It is *one named
customer's reported result*, not a generalizable finding. Cite it as Rakuten's
claim, with the attribution attached, or do not cite it.

The defensible version of the claim is the mechanism, not the number:
**observable learning is debuggable learning.** When every write is attributed
and reversible, you can find and fix a bad memory instead of discovering it as
unexplained model drift.

## 5. Memory poisoning is a security boundary, not just a quality problem

If an agent writes to memory based on content it reads, then **anything that
can influence what the agent reads can influence what it permanently believes.**
A prompt injection that lands in a memory record does not end with the session
— it persists and is retrieved as trusted context later.

Minimum controls:

1. **Separate write authority from read exposure.** The component that ingests
   untrusted content should not be the component with write scope.
2. **Attribute every write to a source**, so injected records can be traced and
   swept.
3. **Keep the delete path fast.** Incident response on a poisoned memory store
   is bounded by how quickly you can remove records.
4. **Treat consolidation as an amplifier.** A merge pass propagates a poisoned
   record into derived records, past the point where source attribution helps.

## 6. The governance checklist

Before a memory system holds anything that matters:

- [ ] Read scope and write scope are both named, and they differ
- [ ] Every write carries a timestamp and a source
- [ ] There is a restore path *and* a hard-delete path
- [ ] Deletion satisfies your regulatory obligations (erasure, not just tombstoning)
- [ ] A human can read the store without a query language
- [ ] Untrusted-content ingestion does not hold write scope
- [ ] Contradictions surface to a human rather than resolving silently

---

## Sources

1. Anthropic — *Built-in memory for Claude Managed Agents*.
   <https://claude.com/blog/claude-managed-agents-memory> — primary source for
   §2, §3, §4.
2. `anthropics/skills` — `skills/claude-api/shared/managed-agents-memory.md`.
   Implementation-level reference for scopes and store semantics.
   <https://github.com/anthropics/skills>
3. Anthropic — memory tool documentation, Claude Developer Platform. Reference
   for the filesystem-backed memory tool surface.
4. OWASP — *Top 10 for LLM Applications*, notably LLM01 (Prompt Injection) and
   the agentic-memory poisoning discussion. Basis for §5.
5. NIST — *AI Risk Management Framework* (AI 100-1), MAP and MEASURE functions.
   Governance framing for auditability requirements.
6. Regulation (EU) 2016/679 (GDPR), Article 17 — right to erasure. Why redaction
   from history is a distinct requirement from version rollback.
7. Anthropic — *Building effective agents* (2024). Design context for
   tool-mediated agent state.

## Related tools in this skill

- `forgetting_policy_linter.py` — §3 (F5 scope, F6 audit, F7 rollback),
  §6 (F4 contradictions)

## references/memory_cost_canon.md (inlined)

# Memory Cost Canon — what remembering actually costs

> The Stanford lens: *what does remembering cost?*
>
> Every figure below is attributed and carries a confidence level. Where the
> popular summary of this research differs from the paper, the paper wins and
> the difference is called out.

---

## 1. The finding that reorders your priorities

**Construction, not retrieval, dominates the lifecycle cost of LLM-mediated
agent memory.**

> "For LLM-mediated agent memory systems, construction energy exceeds total
> query-phase energy across 300 queries."
> — Omri et al., *Agent Memory: Characterization and System Implications of
> Stateful Long-Horizon Workloads*, arXiv:2606.06448 (confidence: **high** —
> direct quote, measured with a phase-aware profiling harness)

This is uncomfortable because query latency is the number you watch: the user
feels it, your dashboard graphs it, your on-call pages on it. Construction is
invisible — it happens after the session, on a background worker, and nobody
has an SLO for it.

The practical consequence: **tuning retrieval on a write-heavy memory system is
optimizing the smaller half of the bill.**

## 2. Normalize by correct answers, never by accuracy alone

Accuracy hides cost. Two systems can report the same benchmark score while
differing by more than an order of magnitude in energy per useful result.

Measured spread across the ten evaluated systems:

| System | Energy per correct answer | Multiple vs baseline |
|---|---|---|
| BM25 (lexical baseline) | 4,145 J | 1× |
| A-Mem | ~115 kJ | ~28× |
| MIRIX | ~197 kJ | ~47× |

> "The spread across agent memory systems exceeds 47×."
> — Omri et al., arXiv:2606.06448 (confidence: **high**)

⚠️ **Correction to a widely-shared summary.** A popular thread describing this
paper states that *"two systems with identical accuracy split by 47 times."*
That is not what the paper reports. The 47× is the **spread across the ten
evaluated systems** (BM25 baseline vs. MIRIX), and A-Mem/MIRIX are described as
a "28–47× premium" — not a pair matched on accuracy. The directional lesson
survives intact and is still the right one: *quote quality and cost together,
always.* But do not cite the 47× as an accuracy-matched comparison.

## 3. The four paradigm families

The paper's taxonomy classifies systems along four axes — **construction,
storage, retrieval, and mutability** — yielding four families:

| Paradigm | Family | Evaluated systems |
|---|---|---|
| I | Long-context memory | `long_context` |
| II | Flat RAG memory | BM25, EmbedRAG |
| III | Structure-augmented RAG | GraphRAG, HippoRAG v2, Mem0, SimpleMem |
| IV | Agentic control flow | Letta, MIRIX, A-Mem |

(confidence: **high** — taxonomy and system list quoted directly)

**No family wins on all three of construction time, query latency, and
accuracy.** The paper is explicit that "no single system is therefore best on
all three axes." This is why `memory_architecture_picker.py` never returns a
"best" — it returns the family that fits your constraints and names the cost
that choice makes you pay.

## 4. Footprint grows monotonically, because nothing forgets

> "At 1M tokens, footprint varies by up to 9× across systems... None of the
> evaluated systems prune or forget by default, so footprint grows
> monotonically under default behavior."
> — Omri et al., arXiv:2606.06448 (confidence: **high**)

Two lessons, in order of importance:

1. **Forgetting is not a feature any of these systems gives you.** If you did
   not build it, you do not have it. This is the entire justification for
   `forgetting_policy_linter.py` treating a missing forgetting rule as a
   blocking failure rather than a warning.
2. **Judge growth slope, not baseline footprint.** A store that starts small
   with a steep slope bankrupts you later than one that starts large and flat —
   but it still bankrupts you, and it does so after you have built on it.

## 5. The ten system recommendations

Paraphrased from the paper (confidence: **high** on existence and substance,
**moderate** on exact wording):

1. Treat system selection as a systems-level decision, beyond accuracy.
2. Account for energy across the full agent lifecycle.
3. Treat construction as background throughput with admission control.
4. Exploit reuse across overlapping inputs.
5. Treat the minimum viable construction LLM as an algorithm-imposed cost floor.
6. Match the cost split to the workload's query arrival pattern.
7. Treat construction time as a hard feasibility constraint for inter-session
   workloads.
8. Make construction cadence system-aware.
9. Evaluate both baseline footprint and cost growth slope.
10. Treat worst-case latency as a selection criterion; LLM-bounded systems need
    caps.

Recommendations 3, 6, 9 and 10 are the ones this skill's tools enforce
mechanically.

## 6. Amortization: the question behind recommendation 4

A constructed record has to be read enough times to justify what it cost to
write. If your agent writes 400 records a day and serves 1,200 queries, each
record serves 3 queries on average — you are paying to remember things nobody
asks about.

`memory_cost_profiler.py` flags this below 10 queries per record. The floor is
a heuristic chosen for this skill, not a number from the paper (confidence:
**low** on the specific threshold, **high** on the principle).

The fix is usually *lazy construction*: build the memory record on second
access rather than eagerly at the end of every session.

---

## Sources

1. Omri, Y., Gan, Z., Broveak, Z., Geens, R., He, Z., Pentland, A., Verhelst,
   M., Weissman, T., Tambe, T. — *Agent Memory: Characterization and System
   Implications of Stateful Long-Horizon Workloads*, arXiv:2606.06448 (2026).
   <https://arxiv.org/abs/2606.06448> — the primary source for §1–§5.
2. MemoryAgentBench — the benchmark suite used for the characterization,
   evaluating accurate retrieval, test-time learning, long-range understanding,
   and selective forgetting.
3. Robertson, S. & Zaragoza, H. — *The Probabilistic Relevance Framework: BM25
   and Beyond* (2009). Establishes the lexical baseline that turns out to be
   the energy-efficiency floor in the Stanford run.
4. Kwon, W. et al. — *Efficient Memory Management for Large Language Model
   Serving with PagedAttention* (vLLM), SOSP 2023. The serving substrate the
   hardware findings sit on.
5. Chase, H. et al. — Mem0 / LangMem / Letta system documentation. Primary
   sources for the Paradigm III and IV systems named above.
6. Gao, Y. et al. — *Retrieval-Augmented Generation for Large Language Models:
   A Survey*, arXiv:2312.10997. Background for the Paradigm II family.
7. Anthropic — *Effective context engineering for AI agents* (2025).
   Practitioner framing of context as a finite, priced resource.

## Related tools in this skill

- `memory_cost_profiler.py` — §1, §2, §6
- `memory_architecture_picker.py` — §3
- `forgetting_policy_linter.py` — §4 (checks F1 and F8)

## references/what_to_keep.md (inlined)

# What To Keep — facts and skills, not logs

> The Microsoft lens: *what is worth keeping?*
>
> Every figure is attributed with a confidence level.

---

## 1. More memory can make an agent worse

The uncomfortable premise of Microsoft Research's **PlugMem**: giving an agent
more raw memory does not monotonically help it. History piles up, retrieval
drowns in near-misses, and the agent burns attention wading through transcripts
for the one line that mattered.

> PlugMem "distinguishes between remembering events, knowing facts, and knowing
> how to perform tasks, with effective decisions relying on the facts and skills
> extracted from those events."
> — Microsoft Research, *PlugMem: A Task-Agnostic Plugin Memory Module for LLM
> Agents* (confidence: **high**)

The structure borrowed here is the classic memory taxonomy from cognitive
psychology — Tulving's split between **episodic** memory (what happened) and
**semantic** memory (what is true), with **procedural** memory (how to do it) as
the third leg. Humans do not replay episodes to make decisions; we act on the
semantic and procedural residue we distilled from them.

**The engineering translation:** your write path's job is *extraction*, not
*archival*. If your memory system stores what happened, you built a log with a
vector index on it.

## 2. Density is the metric, not volume

> PlugMem "enables agents to achieve better results while using significantly
> fewer memory tokens, with efficiency measured by the utility of the
> information delivered relative to the context consumed," reporting "consistent
> gains over generic retrieval and task-specific memory designs across three
> benchmarks while consuming less of the agent's context window."
> — Microsoft Research (confidence: **high** on the directional claim;
> **moderate** on magnitude, as per-benchmark numbers vary)

So the metric to optimize is:

```
decision-relevant information delivered
───────────────────────────────────────
     tokens of context it costs
```

Not "how many records did we store." `memory_density_auditor.py` approximates
the numerator by counting FACT and SKILL records, and the denominator by
estimated tokens.

⚠️ **A note on a related claim.** A widely-shared summary states PlugMem "cuts
context by up to 100×." Microsoft's own materials describe consistent gains at
lower context cost without foregrounding that multiple. Treat any specific
compression multiple as **low confidence** unless you read it in the paper's
results table for your own workload shape.

## 3. Memento — the model manages its own context

Microsoft's **MEMENTO** pushes context management inside the model rather than
bolting orchestration around it. The model learns to segment its reasoning into
blocks, compress each block into a dense "memento" summary, drop the full block
from context, and reason forward attending only to the mementos.

Measured results (confidence: **high** — reported in the paper):

| Metric | Result |
|---|---|
| Memento size target | 15–25% of original block tokens |
| Peak KV cache | ~2.5× reduction (paper reports 2–3× peak memory) |
| Throughput (vLLM) | ~1.75× improvement |
| Training data | OpenMementos — 228K reasoning traces |

Two things a memory engineer should take from it:

**First, this is a learned skill, not an orchestration layer.** It comes from
ordinary fine-tuning on segmented traces. You cannot get it by wrapping a model
in a summarizer loop.

**Second — and this is the subtle one — forgetting is not deletion.**

> "Information from each reasoning block is carried both by the memento text
> and by corresponding KV states, which retain implicit information from the
> original block — removing this channel drops accuracy by 15 percentage points
> on AIME24."
> — *MEMENTO: Teaching LLMs to Manage Their Own Context*, arXiv:2604.09852
> (confidence: **high**)

A shadow of the erased reasoning survives in the KV states. Rebuilding context
from the summary text *alone* costs 15 points. The lesson generalizes beyond
Memento: **a summary is not equivalent to what it summarizes**, and any
architecture that assumes "we distilled it, so we can drop the original" should
measure that assumption rather than trust it.

## 4. The three record types, and how to tell them apart

`memory_density_auditor.py` classifies every record into one of four buckets.
The classification is lexical and deliberately conservative.

| Type | What it is | Signal | Keep? |
|---|---|---|---|
| **FACT** | A declarative truth about the world | `X is Y`, `key: value`, versions, owners, endpoints | Yes — this is semantic memory |
| **SKILL** | A procedure or a rule | numbered steps, `always/never`, `to X, do Y` | Yes — this is procedural memory |
| **LOG** | A record of an event | speaker turns, timestamps, first-person past tense | Extract from it, then drop it |
| **PROSE** | Narrative with no signal either way | none of the above | Distill or move to docs |

**Why PROSE exists as a category.** An earlier version of this classifier
labeled every signal-less block as LOG, which fired the log-heavy finding on any
prose-shaped documentation store — a false positive severe enough to make the
tool untrustworthy. Narrative documentation is neither an event log nor a
retrievable fact; it deserves its own verdict and its own fix (distill it, or
move it out of the memory store).

**Why LOG wins ties.** Mistaking an event for knowledge is the costly direction
of error. A false LOG label costs you a review; a false FACT label puts a
transcript into the retrieval path forever.

## 5. What this means for your write path

Ordered by leverage:

1. **Extract at write time, not read time.** The whole point of paying for
   construction is that the thinking already happened when the query arrives.
2. **Store the conclusion with its provenance, not the conversation.** "Billing
   is owned by the payments team (source: 2026-03 handover doc)" beats the
   thread where that was worked out.
3. **Write the fact so it can go stale detectably.** "Postgres 14 as of
   2026-03" beats "currently on Postgres." Time-relative wording rots silently;
   `memory_density_auditor.py` flags it as `VOLATILE_WORDING`.
4. **Prefer one dense record to five thin ones.** Consolidation is check F3 in
   the forgetting linter for exactly this reason.

---

## Sources

1. Microsoft Research — *PlugMem: A Task-Agnostic Plugin Memory Module for LLM
   Agents*.
   <https://www.microsoft.com/en-us/research/publication/plugmem-a-task-agnostic-plugin-memory-module-for-llm-agents/>
2. Microsoft Research Blog — *From raw interaction to reusable knowledge:
   rethinking memory for AI agents*.
   <https://www.microsoft.com/en-us/research/blog/from-raw-interaction-to-reusable-knowledge-rethinking-memory-for-ai-agents/>
3. Kontonis, V. et al. — *MEMENTO: Teaching LLMs to Manage Their Own Context*,
   arXiv:2604.09852. <https://arxiv.org/abs/2604.09852>
4. `microsoft/OpenMementos` — the 228K-trace public dataset released with
   MEMENTO. <https://huggingface.co/datasets/microsoft/OpenMementos>
5. Tulving, E. — *Episodic and Semantic Memory* (1972), and *Elements of
   Episodic Memory* (1983). The episodic/semantic distinction PlugMem borrows.
6. Anderson, J. R. — *ACT-R* and the declarative/procedural memory split.
   Source of the fact-versus-skill distinction used in the classifier.
7. Anthropic — *Effective context engineering for AI agents* (2025). The
   context-as-finite-budget framing behind the density metric.

## Related tools in this skill

- `memory_density_auditor.py` — §2, §4
- `forgetting_policy_linter.py` — §5 (checks F2 dedup, F3 consolidation)

## assets/forgetting_policy_template.md (inlined)

# Forgetting Policy — <system name>

> Fill this in **before** the store grows. Every section maps to a check in
> `forgetting_policy_linter.py`. F1 and F4 are blocking: a design that fails
> either is not ready, regardless of how good its retrieval is.
>
> Copy the JSON block at the bottom into your own file and lint it.

**System:** ____________________  **Named owner:** ____________________
**Store location:** ____________________  **Reviewed:** ____________

---

## F1 — Explicit forgetting rule (BLOCKING)

*No evaluated memory system prunes or forgets by default. If it is not written
here, the store only grows.*

Choose at least one:

- [ ] **TTL** — records expire after `______` days
- [ ] **Capacity bound** — max `______` records / `______` bytes
  - Eviction order: ____________________________________
  - *(The eviction order IS the policy. "LRU" is a decision, not a default —
    recency is a poor proxy for value, and the fact retrieved once a year is
    often the one you cannot reconstruct.)*
- [ ] **Relevance decay** — score decays unless retrieved; expire below `______`

**Exempt from forgetting** (records that must never expire), and why:

```
________________________________________________________
```

## F2 — Dedup at write time

- [ ] Every write is fingerprinted and near-matches collapsed
- Method: ____________________  Threshold: ____________

*Duplicates do not merely waste tokens — they let a stale copy outrank a
corrected one.*

## F3 — Consolidation / compaction

- [ ] Enabled   Cadence: ____________
- What merges into what: ______________________________
- [ ] Merges preserve the source list of every merged record

*Warning: consolidation is lossy, and it amplifies. A merge pass propagates a
wrong (or poisoned) record into derived records, past the point where source
attribution helps.*

## F4 — Contradiction handling (BLOCKING)

- [ ] Contradictions are **surfaced to a human** with both versions, both
      sources, and both timestamps
- Who resolves them: ____________________
- Where they surface: ____________________

**Explicitly forbidden:** `auto_merge`, `newest_wins`, `overwrite`,
`last_write_wins`.

*Two memories that disagree may both have been true in different contexts.
"Deploys go through Jenkins" and "deploys go through GitHub Actions" is not a
contradiction to resolve — it is a migration to record.*

## F5 — Scope

| | Who | Notes |
|---|---|---|
| **Read** | ______________ | |
| **Write** | ______________ | |

- [ ] Read scope and write scope are different
- [ ] Shared / org-wide stores are read-only
- [ ] Components ingesting untrusted content do **not** hold write scope

## F6 — Audit trail

- [ ] Every write carries a timestamp
- [ ] Every write carries source attribution
- Where audit events are visible: ____________________

*Without attribution you can detect a bad fact but not find its origin — which
means you cannot stop it recurring.*

## F7 — Rollback and delete

- [ ] Earlier versions can be restored
- [ ] A single record can be hard-deleted without a migration
- [ ] Content can be **redacted from history** (distinct from version rollback,
      and what erasure obligations such as GDPR Art. 17 actually require)
- Delete path: ____________________  Typical time to delete: __________

## F8 — Growth-slope monitoring

- [ ] Footprint over time is tracked, not just current size
- Alert threshold (slope): ____________________
- Current baseline: ____________  Current slope: ____________/month

*Slope, not starting size, is what bankrupts a long-lived agent.*

---

## Lint this

```json
{
  "name": "<system name>",
  "forgetting": {
    "rule": "ttl",
    "ttl_days": 365,
    "max_records": 50000,
    "decay": "none"
  },
  "dedup_on_write": true,
  "consolidation": { "enabled": true, "cadence": "weekly" },
  "contradiction_policy": "surface",
  "scope": {
    "read": ["<who reads>"],
    "write": ["<who writes>"]
  },
  "audit_trail": { "timestamp": true, "source_attribution": true },
  "rollback": { "supported": true, "delete_path": "api" },
  "growth_monitoring": { "tracks_slope": true, "baseline_only": false }
}
```

```bash
python scripts/forgetting_policy_linter.py --policy my_policy.json
# exit 0 = PASS · 2 = CONDITIONAL · 4 = FAIL (F1 or F4 failed)
```

**Ship order reminder** — build the write path first and let it fill; add
contradiction detection by hand a few times; add this policy *before* volume
climbs; tune the hardware layer last.

## assets/memory_design_spec.example.json (inlined)

```json
{
  "_comment": "One spec covering every script in the memory-engineering skill. Each top-level block is consumed by a different script; pass this same file to all of them.",
  "_usage": {
    "memory_cost_profiler.py": "--spec  (reads: name, construction, query, pricing_usd_per_mtok, accuracy)",
    "memory_architecture_picker.py": "--constraints  (reads: name, *_sensitivity/_pressure/_need/growth, hard_constraints)",
    "forgetting_policy_linter.py": "--policy  (reads: name, forgetting, dedup_on_write, consolidation, contradiction_policy, scope, audit_trail, rollback, growth_monitoring)",
    "memory_density_auditor.py": "takes --dir or --jsonl instead of this file"
  },
  "name": "support-agent memory store (worked example)",
  "construction": {
    "records_per_day": 400,
    "prompt_tokens_per_record": 12000,
    "output_tokens_per_record": 800,
    "embedding_tokens_per_record": 12000,
    "colocated_with_queries": true
  },
  "query": {
    "queries_per_day": 1200,
    "prompt_tokens_per_query": 2400,
    "output_tokens_per_query": 300,
    "embedding_tokens_per_query": 40
  },
  "pricing_usd_per_mtok": {
    "prompt": 3.0,
    "output": 15.0,
    "embedding": 0.02
  },
  "accuracy": 0.72,
  "query_latency_sensitivity": "high",
  "build_budget_pressure": "medium",
  "recall_need": "high",
  "volume_growth": "high",
  "mutability_need": "medium",
  "hard_constraints": {
    "max_p99_query_ms": 1500,
    "context_window_tokens": 200000,
    "expected_history_tokens": 4000000
  },
  "forgetting": {
    "rule": "ttl",
    "ttl_days": 365,
    "max_records": 50000,
    "decay": "none"
  },
  "dedup_on_write": true,
  "consolidation": {
    "enabled": true,
    "cadence": "weekly"
  },
  "contradiction_policy": "surface",
  "scope": {
    "read": [
      "support-agents"
    ],
    "write": [
      "memory-writer-service"
    ]
  },
  "audit_trail": {
    "timestamp": true,
    "source_attribution": true
  },
  "rollback": {
    "supported": true,
    "delete_path": "api"
  },
  "growth_monitoring": {
    "tracks_slope": false,
    "baseline_only": true
  }
}
```

## assets/memory_engineer_worksheet.md (inlined)

# Memory Engineer Worksheet — the seven forcing questions

Walk these **one at a time**, in order. Each has a recommended answer and a
citation. Do not batch them; the answer to one changes the framing of the next.

Fill this in before writing any memory code. If a question cannot be answered,
that is the finding — stop and go get the answer.

---

**System under review:** ________________________________________
**Date:** ____________  **Owner (a named human):** ____________________

---

## 1. What does one constructed record cost, and how many queries will it serve?

*Why it matters:* Construction energy exceeds total query energy across 300
queries for LLM-mediated memory. The invisible half of the bill is usually the
bigger half.

*Recommended answer:* Under roughly 10 queries per record, build **lazily on
second access** rather than eagerly at the end of every session.

*Citation:* Stanford rec. 4 — `memory_cost_canon.md` §6
*Check with:* `memory_cost_profiler.py`

**Your answer:**

```
cost per record: ______     queries per record: ______
decision: ____________________________________________
```

---

## 2. Which of build cost, query speed, and accuracy are you giving up?

*Why it matters:* No paradigm family wins all three. Refusing to name the
sacrifice does not avoid it — it just means it gets discovered in production.

*Recommended answer:* Name it explicitly and write it down here, so the next
person does not re-litigate it.

*Citation:* Stanford taxonomy — `memory_cost_canon.md` §3
*Check with:* `memory_architecture_picker.py`

**Your answer:**

```
family chosen: ________________________________________
cost accepted: ________________________________________
what would kill this choice: __________________________
```

---

## 3. Is this record a fact, a skill, or an event?

*Why it matters:* Agents do not need to replay what happened; they need the
facts and skills extracted from it. Storing events is what makes retrieval
drown.

*Recommended answer:* Keep facts and skills. Extract from events, then drop the
events.

*Citation:* PlugMem — `what_to_keep.md` §1
*Check with:* `memory_density_auditor.py`

**Your answer:**

```
current FACT/SKILL/LOG/PROSE split: ___________________
extraction happens at:  [ ] write time  [ ] read time  [ ] not at all
```

---

## 4. When two stored memories disagree, what happens?

*Why it matters:* Two memories that disagree may both have been true in
different contexts. Anything automatic destroys the evidence that a conflict
existed — and the conflict is usually the interesting part.

*Recommended answer:* Surface both versions with sources and timestamps to a
human. `newest_wins` and `auto_merge` are not policies, they are defaults
nobody chose.

*Citation:* `forgetting_policy_design.md` §3 — linter check **F4 (blocking)**

**Your answer:**

```
contradiction policy: _________________________________
who resolves it: ______________________________________
```

---

## 5. Who can write to this store, and can you delete one record without a migration?

*Why it matters:* A wrong memory does not fail once — it persists into every
future session that reads it. And anything that influences what the agent reads
can influence what it permanently believes.

*Recommended answer:* Separate read scope from write scope; shared stores
read-only. Keep a hard-delete path you can invoke without a migration.

*Citation:* Anthropic — `memory_control_and_governance.md` §3, §5
*Linter checks:* F5, F6, F7

**Your answer:**

```
read scope: ___________________________________________
write scope: __________________________________________
delete one record without a migration?  [ ] yes  [ ] no
untrusted-content ingestion holds write scope?  [ ] yes  [ ] no
```

---

## 6. What leaves the store, and on what rule?

*Why it matters:* None of the evaluated memory systems prunes or forgets by
default. If you did not build it, you do not have it — and retrofitting it onto
a full store is a migration nobody ever does.

*Recommended answer:* Choose now, while the store is small: a TTL, a capacity
bound **with a stated eviction order**, or relevance decay.

*Citation:* Stanford — `forgetting_policy_design.md` §1, §2 — linter check
**F1 (blocking)**

**Your answer:**

```
mechanism: [ ] TTL ____d  [ ] capacity ______  [ ] decay  [ ] NONE (blocked)
eviction order (if capacity): _________________________
```

---

## 7. Are you tracking footprint growth *slope*, or only current size?

*Why it matters:* At 1M tokens, footprint already varies up to 9× across
systems. Growth slope, not starting size, is what bankrupts a long-lived agent —
and agentic systems compound as the store itself grows.

*Recommended answer:* Track the slope and alert on it.

*Citation:* Stanford rec. 9 — `memory_cost_canon.md` §4 — linter check F8

**Your answer:**

```
slope tracked?  [ ] yes  [ ] no (baseline only)
alert threshold: ______________________________________
```

---

## Sign-off

- [ ] `memory_cost_profiler.py` run; cost per correct answer recorded
- [ ] `memory_architecture_picker.py` run; the accepted cost is named above
- [ ] `memory_density_auditor.py` run; FACT/SKILL/LOG/PROSE split recorded
- [ ] `forgetting_policy_linter.py` exits 0 or 2 — **never 4**
- [ ] Every scheduled pass was run by hand first and changed a decision

**Named owner:** ______________________  **Date:** ____________

## scripts/forgetting_policy_linter.py (inlined — save as forgetting_policy_linter.py to run)

```python
#!/usr/bin/env python3
"""Refuse a memory design that has no forgetting policy.

This is the gate. Everything else in this skill measures a memory system; this
one blocks it.

Stanford's characterization found that none of the ten evaluated memory systems
prunes or forgets by default, so footprint grows monotonically -- and at 1M
tokens, footprint already varies by up to 9x across systems. Growth slope, not
starting size, is what bankrupts a long-lived agent.

Two rules are non-negotiable, and either one failing fails the whole design:

  F1  an explicit forgetting rule must exist (TTL, capacity bound, or decay)
  F4  contradictions must be SURFACED to a human, never auto-merged

F4 is not fussiness. Two memories that disagree may both have been true in
different contexts. A system that silently merges them destroys the only
evidence that the conflict existed.

The remaining checks (F2, F3, F5-F8) degrade the verdict to CONDITIONAL rather
than failing it.

Deterministic policy audit. No LLM calls, no network, stdlib only.

Exit codes:
    0  PASS        -- forgetting is designed
    2  CONDITIONAL -- forgetting exists but the controls around it are thin
    3  invalid input
    4  FAIL        -- no forgetting rule, or contradictions are auto-merged
"""

import argparse
import json
import sys

# Recognized `forgetting.rule` values. Anything outside this set is treated as
# no rule at all -- see _check_forgetting_rule.
KNOWN_FORGETTING_RULES = {"ttl", "capacity", "decay", "none", "never", ""}

VALID_CONTRADICTION_POLICIES = {"surface", "surface_to_human", "flag", "escalate"}
AUTO_MERGE_POLICIES = {"auto_merge", "newest_wins", "overwrite", "last_write_wins"}

SAMPLE_POLICY = {
    "name": "support-agent memory store",
    "forgetting": {
        "rule": "ttl",
        "ttl_days": 365,
        "max_records": 50000,
        "decay": "none",
    },
    "dedup_on_write": True,
    "consolidation": {"enabled": True, "cadence": "weekly"},
    "contradiction_policy": "surface",
    "scope": {"read": ["support-agents"], "write": ["memory-writer-service"]},
    "audit_trail": {"timestamp": True, "source_attribution": True},
    "rollback": {"supported": True, "delete_path": "api"},
    "growth_monitoring": {"tracks_slope": False, "baseline_only": True},
}

FAILING_SAMPLE = {
    "name": "naive vector store (the default everyone ships)",
    "forgetting": {"rule": "none"},
    "dedup_on_write": False,
    "consolidation": {"enabled": False},
    "contradiction_policy": "newest_wins",
    "scope": {},
    "audit_trail": {},
    "rollback": {"supported": False},
    "growth_monitoring": {},
}


def _fail(message: str) -> None:
    print(f"error: {message}", file=sys.stderr)
    raise SystemExit(3)


def _check_forgetting_rule(policy: dict) -> dict:
    """F1 -- pass only on a concrete, named forgetting mechanism.

    This check is allowlist-based on purpose. An earlier version failed only
    when `rule` was literally "none"/""/"never" and inferred PASS from what the
    rule was *not*, so a typo ("asdf") or a declared-but-unconfigured rule
    ("ttl" with ttl_days omitted) fell through to PASS with an empty mechanism
    list -- the blocking gate this whole skill is built around, defeated by a
    misspelling. PASS is now unreachable unless a mechanism is actually found.
    """
    forgetting = policy.get("forgetting") or {}
    if not isinstance(forgetting, dict):
        _fail("'forgetting' must be an object")

    rule = str(forgetting.get("rule", "none")).lower().strip()

    ttl_days = forgetting.get("ttl_days")
    has_ttl = isinstance(ttl_days, (int, float)) and not isinstance(
        ttl_days, bool
    ) and ttl_days > 0

    capacity = forgetting.get("max_records") or forgetting.get("max_bytes")
    has_capacity = isinstance(capacity, (int, float)) and not isinstance(
        capacity, bool
    ) and capacity > 0

    decay = str(forgetting.get("decay", "none")).lower().strip()
    has_decay = rule == "decay" or decay not in {"none", ""}

    mechanisms = []
    if has_ttl:
        mechanisms.append(f"TTL {ttl_days}d")
    if has_capacity:
        mechanisms.append(f"capacity bound ({capacity})")
    if has_decay:
        mechanisms.append("relevance decay")

    if mechanisms:
        return {
            "id": "F1",
            "name": "explicit forgetting rule",
            "status": "PASS",
            "blocking": True,
            "detail": "Forgetting is designed: " + ", ".join(mechanisms) + ".",
            "fix": None,
        }

    # No mechanism found. Say precisely why, so a typo is not mistaken for a
    # deliberate "we decided not to forget".
    if rule not in KNOWN_FORGETTING_RULES:
        detail = (
            f"Unrecognized forgetting rule {rule!r}. Recognized values are "
            f"{sorted(KNOWN_FORGETTING_RULES)}. An unrecognized rule is treated "
            "as no rule -- a misspelling must never read as a policy."
        )
    elif rule in {"ttl", "capacity", "decay"}:
        detail = (
            f"Rule is declared as {rule!r} but carries no usable parameter "
            "(ttl_days > 0, max_records/max_bytes > 0, or a decay setting). "
            "A declared rule with nothing configured forgets exactly as much "
            "as no rule at all."
        )
    else:
        detail = (
            "No TTL, no capacity bound, no decay. The store only grows. This "
            "is the default behaviour of every system Stanford evaluated, and "
            "it is the one thing that makes a long-lived agent unaffordable."
        )

    return {
        "id": "F1",
        "name": "explicit forgetting rule",
        "status": "FAIL",
        "blocking": True,
        "detail": detail,
        "fix": (
            "Pick one before the store gets big: a TTL (ttl_days), a hard "
            "record/byte cap with an eviction order, or a relevance decay that "
            "expires unreferenced records."
        ),
    }


def _check_contradictions(policy: dict) -> dict:
    raw = str(policy.get("contradiction_policy", "")).lower().strip()
    if raw in AUTO_MERGE_POLICIES:
        return {
            "id": "F4",
            "name": "contradictions surfaced, never auto-merged",
            "status": "FAIL",
            "blocking": True,
            "detail": (
                f"Contradiction policy is '{raw}', which resolves conflicts "
                "silently. Two memories that disagree may both have been true "
                "in different contexts; auto-merging destroys the evidence "
                "that the conflict existed."
            ),
            "fix": (
                "Change the policy to surface the conflict to a human with "
                "both versions and their sources. The system surfaces, the "
                "human decides."
            ),
        }
    if raw not in VALID_CONTRADICTION_POLICIES:
        return {
            "id": "F4",
            "name": "contradictions surfaced, never auto-merged",
            "status": "FAIL",
            "blocking": True,
            "detail": (
                f"No contradiction policy declared (got '{raw or 'nothing'}'). "
                "Undeclared means whatever the storage layer does by default, "
                "which is almost always last-write-wins."
            ),
            "fix": (
                "Declare 'contradiction_policy': 'surface' and build the "
                "surfacing path before the store holds conflicting facts."
            ),
        }
    return {
        "id": "F4",
        "name": "contradictions surfaced, never auto-merged",
        "status": "PASS",
        "blocking": True,
        "detail": f"Contradiction policy is '{raw}' -- a human resolves conflicts.",
        "fix": None,
    }


def _simple_check(
    check_id: str, name: str, ok: bool, detail_ok: str, detail_bad: str, fix: str
) -> dict:
    return {
        "id": check_id,
        "name": name,
        "status": "PASS" if ok else "WARN",
        "blocking": False,
        "detail": detail_ok if ok else detail_bad,
        "fix": None if ok else fix,
    }


def lint(policy: dict) -> dict:
    if not isinstance(policy, dict):
        _fail("policy must be a JSON object")

    scope = policy.get("scope") or {}
    audit = policy.get("audit_trail") or {}
    rollback = policy.get("rollback") or {}
    consolidation = policy.get("consolidation") or {}
    growth = policy.get("growth_monitoring") or {}

    checks = [
        _check_forgetting_rule(policy),
        _simple_check(
            "F2",
            "dedup at write time",
            bool(policy.get("dedup_on_write")),
            "Duplicates are collapsed on the way in.",
            "No write-time dedup. Duplicates let a stale copy outrank a corrected one.",
            "Hash or fingerprint each record at write and collapse near-matches.",
        ),
        _simple_check(
            "F3",
            "consolidation / compaction",
            bool(consolidation.get("enabled")),
            f"Consolidation runs ({consolidation.get('cadence', 'cadence unspecified')}).",
            "Nothing compacts many small records into fewer dense ones.",
            "Schedule a consolidation pass that merges related records into one denser record.",
        ),
        _check_contradictions(policy),
        _simple_check(
            "F5",
            "read and write scope",
            bool(scope.get("read")) and bool(scope.get("write")),
            "Read and write scopes are both named.",
            "Read scope, write scope, or both are undeclared -- anything can write anything.",
            "Name who may read and who may write. An org-wide store should usually be read-only.",
        ),
        _simple_check(
            "F6",
            "audit trail",
            bool(audit.get("timestamp")) and bool(audit.get("source_attribution")),
            "Every write carries a timestamp and a source.",
            "Writes are not fully attributed, so a wrong memory cannot be traced to its origin.",
            "Record timestamp plus source attribution on every write.",
        ),
        _simple_check(
            "F7",
            "rollback and delete path",
            bool(rollback.get("supported")),
            "Earlier versions can be restored and records can be deleted.",
            "No rollback. A wrong memory persists into every future session that reads it.",
            "Add a restore path and a hard-delete path you can invoke without a migration.",
        ),
        _simple_check(
            "F8",
            "growth-slope monitoring",
            bool(growth.get("tracks_slope")),
            "Growth slope is tracked, not just current size.",
            "Only baseline size is watched. Slope, not starting size, is what bankrupts the store.",
            "Track footprint over time and alert on the slope, per Stanford recommendation 9.",
        ),
    ]

    blocking_failures = [c for c in checks if c["blocking"] and c["status"] == "FAIL"]
    warnings = [c for c in checks if c["status"] == "WARN"]

    if blocking_failures:
        verdict = "FAIL"
        exit_code = 4
        summary = (
            "This design does not forget on purpose. "
            + " ".join(f"{c['id']} failed." for c in blocking_failures)
        )
    elif warnings:
        verdict = "CONDITIONAL"
        exit_code = 2
        summary = (
            f"Forgetting is designed, but {len(warnings)} control"
            f"{'s are' if len(warnings) != 1 else ' is'} missing around it."
        )
    else:
        verdict = "PASS"
        exit_code = 0
        summary = "Forgetting is designed and the controls around it are in place."

    return {
        "name": policy.get("name", "unnamed memory design"),
        "verdict": verdict,
        "exit_code": exit_code,
        "summary": summary,
        "passed": sum(1 for c in checks if c["status"] == "PASS"),
        "total": len(checks),
        "checks": checks,
    }


def render(report: dict) -> str:
    lines = []
    lines.append(f"FORGETTING POLICY LINT - {report['name']}")
    lines.append("=" * 68)
    lines.append(f"VERDICT: {report['verdict']}  ({report['passed']}/{report['total']} checks pass)")
    lines.append(f"{report['summary']}")
    lines.append("")

    for check in report["checks"]:
        blocking = " [BLOCKING]" if check["blocking"] else ""
        lines.append(
            f"  {check['status']}  {check['id']}  {check['name']}{blocking}"
        )
        lines.append(f"        {check['detail']}")
        if check["fix"]:
            lines.append(f"        -> {check['fix']}")
        lines.append("")

    if report["verdict"] == "FAIL":
        lines.append(
            "Blocked. A storer optimizes what a system remembers; a memory\n"
            "engineer optimizes what it forgets. Fix the blocking checks before\n"
            "this design goes near real volume."
        )
    return "\n".join(lines)


def main() -> int:
    parser = argparse.ArgumentParser(
        description=(
            "Audit a memory design against eight forgetting-policy checks. "
            "Fails the design if it has no forgetting rule or auto-merges "
            "contradictions."
        ),
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog=(
            "Examples:\n"
            "  forgetting_policy_linter.py --sample\n"
            "  forgetting_policy_linter.py --sample-failing\n"
            "  forgetting_policy_linter.py --policy design.json --output json\n"
        ),
    )
    # Not required=True: argparse enforces a required group during
    # parse_args(), which made --print-sample-spec unreachable on its own.
    # Validated explicitly after the print-and-exit branch instead.
    source = parser.add_mutually_exclusive_group(required=False)
    source.add_argument("--policy", help="path to a memory design policy JSON file")
    source.add_argument(
        "--sample",
        action="store_true",
        help="lint the built-in passing sample policy",
    )
    source.add_argument(
        "--sample-failing",
        action="store_true",
        help="lint a policy with no forgetting rule (shows what the gate blocks)",
    )
    parser.add_argument(
        "--output",
        choices=["text", "json"],
        default="text",
        help="output format (default: text)",
    )
    parser.add_argument(
        "--print-sample-spec",
        action="store_true",
        help="print the sample policy JSON and exit (use as a template)",
    )
    args = parser.parse_args()

    if args.print_sample_spec:
        print(json.dumps(SAMPLE_POLICY, indent=2))
        return 0

    if not (args.policy or args.sample or args.sample_failing):
        parser.error(
            "one of --policy, --sample, --sample-failing, or --print-sample-spec is required"
        )

    if args.sample:
        policy = SAMPLE_POLICY
    elif args.sample_failing:
        policy = FAILING_SAMPLE
    else:
        try:
            with open(args.policy, "r", encoding="utf-8") as handle:
                policy = json.load(handle)
        except FileNotFoundError:
            _fail(f"policy file not found: {args.policy}")
        except json.JSONDecodeError as exc:
            _fail(f"policy file is not valid JSON: {exc}")

    report = lint(policy)

    if args.output == "json":
        print(json.dumps(report, indent=2))
    else:
        print(render(report))

    return report["exit_code"]


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/memory_architecture_picker.py (inlined — save as memory_architecture_picker.py to run)

```python
#!/usr/bin/env python3
"""Pick which memory cost to pay on purpose -- there is no best system.

The Stanford characterization (arXiv:2606.06448) evaluated ten memory systems
across four paradigm families and found no single system wins on construction
time, query latency, and accuracy at once. So this tool never returns "best".
It returns the family that fits the stated constraints and names, explicitly,
the cost that choice makes you pay.

The four families, and the taxonomy axes they are scored on (construction,
storage, retrieval, mutability):

  long_context        Paradigm I   -- keep raw history in the window
  flat_rag            Paradigm II  -- BM25 / embedding retrieval over chunks
  structured_rag      Paradigm III -- GraphRAG / Mem0-style extraction
  agentic             Paradigm IV  -- Letta / MIRIX-style agentic control flow

When the top two families score within AMBIGUITY_MARGIN of each other, the tool
refuses to pick and names the one question that would break the tie.

Deterministic scoring only. No LLM calls, no network, stdlib only.

Exit codes:
    0  a single family fits the constraints
    2  ambiguous -- two families tie; a tie-breaking question is printed
    3  invalid input
    4  no family satisfies a hard constraint
"""

import argparse
import json
import sys

AMBIGUITY_MARGIN = 0.06

# Per-family profile. Scores are 0-1 where higher is better on that axis.
# Values encode the qualitative ordering reported in the Stanford
# characterization, not measurements from any one deployment.
FAMILIES = {
    "long_context": {
        "label": "Paradigm I - Long-context memory",
        "examples": "raw history in the context window",
        "build_cheapness": 1.00,  # no construction at all
        "query_speed": 0.25,  # quadratic attention over the whole history
        "recall_quality": 0.55,  # strong within window, cliff-edge outside it
        "scales_with_volume": 0.10,  # hard context ceiling
        "mutability": 0.20,  # cannot selectively update or delete
        "cost_you_pay": (
            "Query latency and a hard ceiling. Cheap to build because there is "
            "no write path, but cost grows quadratically with history and "
            "prefix caching collapses across sessions."
        ),
        "kills_it": "history that outgrows the context window",
    },
    "flat_rag": {
        "label": "Paradigm II - Flat RAG memory",
        "examples": "BM25, EmbedRAG",
        "build_cheapness": 0.85,  # indexing only, no LLM in the write path
        "query_speed": 0.80,
        "recall_quality": 0.55,  # blunt: no relation between chunks
        "scales_with_volume": 0.85,
        "mutability": 0.75,  # re-index a document, but no fact-level edit
        "cost_you_pay": (
            "Precision. Builds almost instantly and stays cheap, but retrieval "
            "is blunt -- it returns chunks that mention the topic, not the "
            "fact that answers the question."
        ),
        "kills_it": "questions whose answer spans several documents",
    },
    "structured_rag": {
        "label": "Paradigm III - Structure-augmented RAG",
        "examples": "GraphRAG, Mem0, HippoRAG v2",
        "build_cheapness": 0.25,  # LLM-mediated extraction on every write
        "query_speed": 0.90,  # small, pre-distilled payload at query time
        "recall_quality": 0.85,
        "scales_with_volume": 0.70,
        "mutability": 0.80,  # fact-level update and delete
        "cost_you_pay": (
            "Construction. Answers fast because the thinking already happened "
            "at write time -- which is exactly why the write path can cost "
            "more than every query it will ever serve."
        ),
        "kills_it": "a write budget that cannot absorb an LLM call per record",
    },
    "agentic": {
        "label": "Paradigm IV - Agentic control flow",
        "examples": "Letta, MIRIX, A-Mem",
        "build_cheapness": 0.10,  # multi-step agent loop per write
        "query_speed": 0.45,  # unbounded LLM-mediated retrieval loop
        "recall_quality": 0.90,
        "scales_with_volume": 0.45,  # footprint compounds as the store grows
        "mutability": 0.95,  # the agent can rewrite its own memory
        "cost_you_pay": (
            "Everything except recall. Highest energy per correct answer in "
            "the Stanford run, worst-case query latency is unbounded without "
            "an explicit cap, and footprint compounds as the store grows."
        ),
        "kills_it": "a hard p99 latency SLO, or an unbounded footprint budget",
    },
}

# Which constraint drives which axis, and how heavily.
WEIGHTS = {
    "query_latency_sensitivity": ("query_speed", 0.28),
    "build_budget_pressure": ("build_cheapness", 0.26),
    "recall_need": ("recall_quality", 0.24),
    "volume_growth": ("scales_with_volume", 0.12),
    "mutability_need": ("mutability", 0.10),
}

LEVELS = {"low": 0.15, "medium": 0.5, "high": 1.0}

# Keyed by the two tied families. Lookup normalizes the pair with sorted(), so
# these keys are normalized too -- see the guard below. Authored in whatever
# order reads naturally; order is not significant.
_TIE_BREAKERS_RAW = {
    ("flat_rag", "structured_rag"): (
        "Does a correct answer usually require joining facts that live in "
        "different sessions? If yes, pay for structured extraction. If a single "
        "well-retrieved chunk normally answers it, stay flat."
    ),
    ("structured_rag", "agentic"): (
        "Does your memory need to correct itself without a human in the loop? "
        "If yes, go agentic and cap its retrieval loop. If a human reviews "
        "corrections, structured extraction is cheaper for the same recall."
    ),
    ("long_context", "flat_rag"): (
        "Will the history exceed the context window within your planning "
        "horizon? If yes, build the retrieval path now -- migrating later costs "
        "a full re-index. If not, raw context is free."
    ),
    ("long_context", "structured_rag"): (
        "Is the value in the raw transcript or in the facts extracted from it? "
        "If a human would summarize before reusing it, extract at write time."
    ),
}

# Normalize every key to its sorted form, because the lookup below sorts the
# tied pair. Without this, a key authored in the other order is unreachable and
# the tool silently falls back to the generic question -- no error, just a worse
# answer. This repo has no test suite, so the collision check runs at import.
TIE_BREAKERS = {}
for _pair, _question in _TIE_BREAKERS_RAW.items():
    _key = tuple(sorted(_pair))
    if _key in TIE_BREAKERS:
        raise AssertionError(
            f"duplicate tie-breaker for {_key} after normalization -- two "
            "entries describe the same family pair"
        )
    TIE_BREAKERS[_key] = _question
del _pair, _question, _key

SAMPLE_CONSTRAINTS = {
    "name": "customer-support agent, 18-month retention",
    "query_latency_sensitivity": "high",
    "build_budget_pressure": "medium",
    "recall_need": "high",
    "volume_growth": "high",
    "mutability_need": "medium",
    "hard_constraints": {
        "max_p99_query_ms": 1500,
        "context_window_tokens": 200000,
        "expected_history_tokens": 4000000,
    },
}


def _fail(message: str) -> None:
    print(f"error: {message}", file=sys.stderr)
    raise SystemExit(3)


def _level(constraints: dict, key: str) -> float:
    raw = constraints.get(key, "medium")
    if isinstance(raw, (int, float)) and not isinstance(raw, bool):
        value = float(raw)
        if not 0.0 <= value <= 1.0:
            _fail(f"'{key}' as a number must be in [0, 1], got {value}")
        return value
    if not isinstance(raw, str) or raw.lower() not in LEVELS:
        _fail(f"'{key}' must be one of {sorted(LEVELS)} or a number in [0, 1]")
    return LEVELS[raw.lower()]


def _hard_constraint_kills(family, hard):
    """Return a disqualifying reason, or None if the family survives."""
    window = hard.get("context_window_tokens")
    history = hard.get("expected_history_tokens")
    if family == "long_context" and window and history and history > window:
        return (
            f"expected history ({history:,} tokens) exceeds the context window "
            f"({window:,} tokens) -- raw context cannot hold it"
        )

    p99 = hard.get("max_p99_query_ms")
    if family == "agentic" and p99 and p99 < 3000:
        return (
            f"p99 budget of {p99} ms cannot absorb an uncapped agentic "
            "retrieval loop"
        )
    if family == "long_context" and p99 and p99 < 1000:
        return (
            f"p99 budget of {p99} ms cannot absorb quadratic attention over "
            "full history"
        )
    return None


def pick(constraints: dict) -> dict:
    if not isinstance(constraints, dict):
        _fail("constraints must be a JSON object")

    hard = constraints.get("hard_constraints", {})
    if not isinstance(hard, dict):
        _fail("'hard_constraints' must be an object")

    levels = {key: _level(constraints, key) for key in WEIGHTS}

    scored = []
    disqualified = []
    for name, profile in FAMILIES.items():
        reason = _hard_constraint_kills(name, hard)
        if reason:
            disqualified.append(
                {"family": name, "label": profile["label"], "reason": reason}
            )
            continue
        score = 0.0
        breakdown = {}
        for constraint_key, (axis, weight) in WEIGHTS.items():
            contribution = levels[constraint_key] * weight * profile[axis]
            breakdown[axis] = round(contribution, 4)
            score += contribution
        scored.append(
            {
                "family": name,
                "label": profile["label"],
                "examples": profile["examples"],
                "score": round(score, 4),
                "breakdown": breakdown,
                "cost_you_pay": profile["cost_you_pay"],
                "kills_it": profile["kills_it"],
            }
        )

    if not scored:
        return {
            "name": constraints.get("name", "unnamed workload"),
            "verdict": "NO-VIABLE-FAMILY",
            "ranked": [],
            "disqualified": disqualified,
            "recommendation": None,
            "tie_breaker": None,
        }

    scored.sort(key=lambda item: item["score"], reverse=True)
    winner = scored[0]

    tie_breaker = None
    verdict = "RECOMMENDED"
    if len(scored) > 1:
        runner_up = scored[1]
        gap = winner["score"] - runner_up["score"]
        if gap < AMBIGUITY_MARGIN:
            verdict = "AMBIGUOUS"
            pair = tuple(sorted([winner["family"], runner_up["family"]]))
            tie_breaker = {
                "between": [winner["label"], runner_up["label"]],
                "gap": round(gap, 4),
                "question": TIE_BREAKERS.get(
                    pair,
                    "Which cost hurts you more in production: a slow write path "
                    "or a blunt retrieval result? Answer that and the choice "
                    "resolves.",
                ),
            }

    return {
        "name": constraints.get("name", "unnamed workload"),
        "verdict": verdict,
        "ranked": scored,
        "disqualified": disqualified,
        "recommendation": None if verdict == "AMBIGUOUS" else winner,
        "tie_breaker": tie_breaker,
    }


def render(result: dict) -> str:
    lines = []
    lines.append(f"MEMORY ARCHITECTURE - {result['name']}")
    lines.append("=" * 68)
    lines.append(f"VERDICT: {result['verdict']}")
    lines.append("")

    if result["verdict"] == "NO-VIABLE-FAMILY":
        lines.append("Every family was disqualified by a hard constraint.")
        lines.append("Relax a hard constraint, or split the workload in two.")
        lines.append("")
    elif result["recommendation"]:
        rec = result["recommendation"]
        lines.append(f"Use: {rec['label']}  ({rec['examples']})")
        lines.append("")
        lines.append("The cost you are choosing to pay:")
        lines.append(f"  {rec['cost_you_pay']}")
        lines.append("")
        lines.append(f"What would kill this choice: {rec['kills_it']}")
        lines.append("")
    else:
        tie = result["tie_breaker"]
        lines.append(f"Too close to call ({tie['gap']:.3f} apart):")
        for label in tie["between"]:
            lines.append(f"  - {label}")
        lines.append("")
        lines.append("Answer this before picking:")
        lines.append(f"  {tie['question']}")
        lines.append("")

    if result["ranked"]:
        lines.append("Ranked")
        lines.append("-" * 68)
        for index, item in enumerate(result["ranked"], start=1):
            lines.append(f"  {index}. {item['label']:<42} {item['score']:.4f}")
        lines.append("")

    if result["disqualified"]:
        lines.append("Disqualified by hard constraints")
        lines.append("-" * 68)
        for item in result["disqualified"]:
            lines.append(f"  {item['label']}")
            lines.append(f"    {item['reason']}")
        lines.append("")

    lines.append(
        "No family wins on build cost, query speed, and accuracy at once.\n"
        "This is a choice of which cost to pay, not a ranking of quality."
    )
    return "\n".join(lines)


def main() -> int:
    parser = argparse.ArgumentParser(
        description=(
            "Recommend an agent memory paradigm from stated constraints, and "
            "name the cost that choice makes you pay."
        ),
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog=(
            "Examples:\n"
            "  memory_architecture_picker.py --sample\n"
            "  memory_architecture_picker.py --constraints workload.json\n"
            "  memory_architecture_picker.py --sample --output json\n"
        ),
    )
    # Not required=True: argparse enforces a required group during
    # parse_args(), which made --print-sample-spec unreachable on its own.
    # Validated explicitly after the print-and-exit branch instead.
    source = parser.add_mutually_exclusive_group(required=False)
    source.add_argument("--constraints", help="path to a constraints JSON file")
    source.add_argument(
        "--sample",
        action="store_true",
        help="run against the built-in sample constraints",
    )
    parser.add_argument(
        "--output",
        choices=["text", "json"],
        default="text",
        help="output format (default: text)",
    )
    parser.add_argument(
        "--print-sample-spec",
        action="store_true",
        help="print the sample constraints JSON and exit (use as a template)",
    )
    args = parser.parse_args()

    if args.print_sample_spec:
        print(json.dumps(SAMPLE_CONSTRAINTS, indent=2))
        return 0

    if not (args.constraints or args.sample):
        parser.error(
            "one of --constraints, --sample, or --print-sample-spec is required"
        )

    if args.sample:
        constraints = SAMPLE_CONSTRAINTS
    else:
        try:
            with open(args.constraints, "r", encoding="utf-8") as handle:
                constraints = json.load(handle)
        except FileNotFoundError:
            _fail(f"constraints file not found: {args.constraints}")
        except json.JSONDecodeError as exc:
            _fail(f"constraints file is not valid JSON: {exc}")

    result = pick(constraints)

    if args.output == "json":
        print(json.dumps(result, indent=2))
    else:
        print(render(result))

    if result["verdict"] == "NO-VIABLE-FAMILY":
        return 4
    if result["verdict"] == "AMBIGUOUS":
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/memory_cost_profiler.py (inlined — save as memory_cost_profiler.py to run)

```python
#!/usr/bin/env python3
"""Price the write path of an agent memory system, not just the query path.

The Stanford characterization (arXiv:2606.06448) found that for LLM-mediated
memory systems, construction energy exceeds total query-phase energy across 300
queries. Everyone watches query latency because the user feels it; the bill is
paid at construction, which the user never sees.

This tool splits a memory workload into its construction and query phases,
computes cost per *correct* answer (never accuracy alone), and reports the
amortization ratio -- how many queries each constructed record has to serve
before the write that produced it pays for itself.

Deterministic arithmetic only. No LLM calls, no network, stdlib only.

Exit codes:
    0  profile produced, no blocking finding
    2  actionable finding (write-path dominant, under-amortized, or
       construction co-located with latency-sensitive queries)
    3  invalid input
"""

import argparse
import json
import sys

# Cost split beyond which construction is judged to dominate the lifecycle.
WRITE_DOMINANT_SHARE = 0.50

# Below this many queries per constructed record, the write path has not been
# amortized (Stanford recommendation 4: exploit reuse; recommendation 6: match
# the cost split to the workload's query arrival pattern).
MIN_AMORTIZATION_QUERIES = 10.0

SAMPLE_SPEC = {
    "name": "support-agent-memory (structure-augmented RAG)",
    "construction": {
        "records_per_day": 400,
        "prompt_tokens_per_record": 12000,
        "output_tokens_per_record": 800,
        "embedding_tokens_per_record": 12000,
        "colocated_with_queries": True,
    },
    "query": {
        "queries_per_day": 1200,
        "prompt_tokens_per_query": 2400,
        "output_tokens_per_query": 300,
        "embedding_tokens_per_query": 40,
    },
    "pricing_usd_per_mtok": {
        "prompt": 3.0,
        "output": 15.0,
        "embedding": 0.02,
    },
    "accuracy": 0.72,
}


def _fail(message: str) -> None:
    print(f"error: {message}", file=sys.stderr)
    raise SystemExit(3)


def _number(container: dict, key: str, where: str, *, default=None) -> float:
    if key not in container:
        if default is not None:
            return float(default)
        _fail(f"missing required field '{key}' in {where}")
    value = container[key]
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        _fail(f"field '{key}' in {where} must be a number, got {type(value).__name__}")
    if value < 0:
        _fail(f"field '{key}' in {where} must be >= 0, got {value}")
    return float(value)


def _phase_cost(
    prompt_tokens: float,
    output_tokens: float,
    embedding_tokens: float,
    pricing: dict,
) -> dict:
    """Cost of one phase, in USD, broken out by token class."""
    per_mtok = 1_000_000.0
    prompt_cost = prompt_tokens / per_mtok * pricing["prompt"]
    output_cost = output_tokens / per_mtok * pricing["output"]
    embedding_cost = embedding_tokens / per_mtok * pricing["embedding"]
    return {
        "prompt_tokens": round(prompt_tokens, 2),
        "output_tokens": round(output_tokens, 2),
        "embedding_tokens": round(embedding_tokens, 2),
        "prompt_usd": round(prompt_cost, 6),
        "output_usd": round(output_cost, 6),
        "embedding_usd": round(embedding_cost, 6),
        "total_usd": round(prompt_cost + output_cost + embedding_cost, 6),
    }


def profile(spec: dict) -> dict:
    if not isinstance(spec, dict):
        _fail("spec must be a JSON object")

    construction = spec.get("construction")
    query = spec.get("query")
    if not isinstance(construction, dict):
        _fail("spec must contain a 'construction' object")
    if not isinstance(query, dict):
        _fail("spec must contain a 'query' object")

    pricing_raw = spec.get("pricing_usd_per_mtok", {})
    if not isinstance(pricing_raw, dict):
        _fail("'pricing_usd_per_mtok' must be an object")
    pricing = {
        "prompt": _number(pricing_raw, "prompt", "pricing_usd_per_mtok", default=3.0),
        "output": _number(pricing_raw, "output", "pricing_usd_per_mtok", default=15.0),
        "embedding": _number(
            pricing_raw, "embedding", "pricing_usd_per_mtok", default=0.02
        ),
    }

    records = _number(construction, "records_per_day", "construction")
    queries = _number(query, "queries_per_day", "query")

    build = _phase_cost(
        records * _number(construction, "prompt_tokens_per_record", "construction"),
        records * _number(construction, "output_tokens_per_record", "construction"),
        records
        * _number(
            construction, "embedding_tokens_per_record", "construction", default=0
        ),
        pricing,
    )
    read = _phase_cost(
        queries * _number(query, "prompt_tokens_per_query", "query"),
        queries * _number(query, "output_tokens_per_query", "query"),
        queries * _number(query, "embedding_tokens_per_query", "query", default=0),
        pricing,
    )

    total = build["total_usd"] + read["total_usd"]
    build_share = build["total_usd"] / total if total > 0 else 0.0

    accuracy = spec.get("accuracy")
    if accuracy is None:
        _fail(
            "spec must contain 'accuracy' (0-1). Cost per correct answer is the "
            "whole point -- a quality number without a cost number is the "
            "measurement this tool exists to refuse."
        )
    accuracy = float(accuracy)
    if not 0.0 < accuracy <= 1.0:
        _fail(f"'accuracy' must be in (0, 1], got {accuracy}")

    cost_per_query = total / queries if queries > 0 else 0.0
    cost_per_correct = cost_per_query / accuracy
    amortization = queries / records if records > 0 else float("inf")
    colocated = bool(construction.get("colocated_with_queries", False))

    findings = []
    if build_share > WRITE_DOMINANT_SHARE:
        findings.append(
            {
                "code": "WRITE_PATH_DOMINANT",
                "severity": "high",
                "detail": (
                    f"Construction is {build_share:.0%} of daily spend "
                    f"(${build['total_usd']:.2f} build vs "
                    f"${read['total_usd']:.2f} query). The cost you tuned is not "
                    "the cost you pay."
                ),
                "action": (
                    "Cut construction tokens before touching retrieval: batch "
                    "writes, dedup before extraction, or drop to a cheaper "
                    "construction model."
                ),
            }
        )
    if amortization < MIN_AMORTIZATION_QUERIES:
        findings.append(
            {
                "code": "UNDER_AMORTIZED",
                "severity": "high",
                "detail": (
                    f"Each constructed record serves only {amortization:.1f} "
                    f"queries (floor {MIN_AMORTIZATION_QUERIES:.0f}). You are "
                    "paying to remember things nobody asks about."
                ),
                "action": (
                    "Write less, or write later: build memory lazily on second "
                    "access rather than eagerly on every session."
                ),
            }
        )
    if colocated:
        findings.append(
            {
                "code": "CONSTRUCTION_COLOCATED",
                "severity": "medium",
                "detail": (
                    "Construction shares a scheduler with latency-sensitive "
                    "queries. Construction is prefill-heavy, so a large write "
                    "stalls exactly the query a user is waiting on."
                ),
                "action": (
                    "Treat construction as a background job with admission "
                    "control: rate-limit, batch, or defer it off the "
                    "latency-sensitive path."
                ),
            }
        )

    # The verdict names the actual dominant problem, so it can never disagree
    # with the findings list below it.
    codes = {f["code"] for f in findings}
    if "WRITE_PATH_DOMINANT" in codes:
        verdict = "WRITE-PATH-DOMINANT"
    elif "UNDER_AMORTIZED" in codes:
        verdict = "UNDER-AMORTIZED"
    elif "CONSTRUCTION_COLOCATED" in codes:
        verdict = "NEEDS-SCHEDULING-FIX"
    elif build_share < 0.15:
        verdict = "QUERY-DOMINANT"
    else:
        verdict = "BALANCED"

    return {
        "name": spec.get("name", "unnamed memory system"),
        "verdict": verdict,
        "daily_cost_usd": {
            "construction": build["total_usd"],
            "query": read["total_usd"],
            "total": round(total, 6),
            "construction_share": round(build_share, 4),
        },
        "construction_phase": build,
        "query_phase": read,
        "quality_and_cost": {
            "accuracy": accuracy,
            "cost_per_query_usd": round(cost_per_query, 6),
            "cost_per_correct_answer_usd": round(cost_per_correct, 6),
            "note": (
                "Never quote accuracy without cost per correct answer. Two "
                "systems at identical accuracy can differ by more than an "
                "order of magnitude on this number."
            ),
        },
        "amortization": {
            "queries_per_constructed_record": (
                round(amortization, 2) if amortization != float("inf") else None
            ),
            "floor": MIN_AMORTIZATION_QUERIES,
        },
        "findings": findings,
    }


def render(report: dict) -> str:
    lines = []
    lines.append(f"MEMORY COST PROFILE - {report['name']}")
    lines.append("=" * 68)
    lines.append(f"VERDICT: {report['verdict']}")
    lines.append("")

    cost = report["daily_cost_usd"]
    lines.append("Daily cost split")
    lines.append("-" * 68)
    lines.append(
        f"  construction  ${cost['construction']:>10.2f}  "
        f"({cost['construction_share']:.0%} of total)"
    )
    lines.append(
        f"  query         ${cost['query']:>10.2f}  "
        f"({1 - cost['construction_share']:.0%} of total)"
    )
    lines.append(f"  total         ${cost['total']:>10.2f}")
    lines.append("")

    qc = report["quality_and_cost"]
    lines.append("Quality AND cost (never one without the other)")
    lines.append("-" * 68)
    lines.append(f"  accuracy                    {qc['accuracy']:.1%}")
    lines.append(f"  cost per query              ${qc['cost_per_query_usd']:.6f}")
    lines.append(
        f"  cost per CORRECT answer     ${qc['cost_per_correct_answer_usd']:.6f}"
    )
    lines.append("")

    amort = report["amortization"]
    if amort["queries_per_constructed_record"] is not None:
        lines.append(
            f"Amortization: {amort['queries_per_constructed_record']} queries per "
            f"constructed record (floor {amort['floor']:.0f})"
        )
        lines.append("")

    if report["findings"]:
        lines.append(f"Findings ({len(report['findings'])})")
        lines.append("-" * 68)
        for finding in report["findings"]:
            lines.append(f"  [{finding['severity'].upper()}] {finding['code']}")
            lines.append(f"    {finding['detail']}")
            lines.append(f"    -> {finding['action']}")
            lines.append("")
    else:
        lines.append("No blocking findings. Re-run when volume or pricing changes.")
        lines.append("")

    return "\n".join(lines)


def main() -> int:
    parser = argparse.ArgumentParser(
        description=(
            "Profile the construction (write) and query (read) phases of an "
            "agent memory system, and report cost per correct answer."
        ),
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog=(
            "Examples:\n"
            "  memory_cost_profiler.py --sample\n"
            "  memory_cost_profiler.py --spec workload.json\n"
            "  memory_cost_profiler.py --sample --output json\n"
        ),
    )
    # Not required=True: argparse enforces a required group during
    # parse_args(), which made --print-sample-spec unreachable on its own.
    # Validated explicitly after the print-and-exit branch instead.
    source = parser.add_mutually_exclusive_group(required=False)
    source.add_argument("--spec", help="path to a memory workload spec JSON file")
    source.add_argument(
        "--sample",
        action="store_true",
        help="profile the built-in sample workload (no input file needed)",
    )
    parser.add_argument(
        "--output",
        choices=["text", "json"],
        default="text",
        help="output format (default: text)",
    )
    parser.add_argument(
        "--print-sample-spec",
        action="store_true",
        help="print the sample spec JSON and exit (use as a template)",
    )
    args = parser.parse_args()

    if args.print_sample_spec:
        print(json.dumps(SAMPLE_SPEC, indent=2))
        return 0

    if not (args.spec or args.sample):
        parser.error(
            "one of --spec, --sample, or --print-sample-spec is required"
        )

    if args.sample:
        spec = SAMPLE_SPEC
    else:
        try:
            with open(args.spec, "r", encoding="utf-8") as handle:
                spec = json.load(handle)
        except FileNotFoundError:
            _fail(f"spec file not found: {args.spec}")
        except json.JSONDecodeError as exc:
            _fail(f"spec file is not valid JSON: {exc}")

    report = profile(spec)

    if args.output == "json":
        print(json.dumps(report, indent=2))
    else:
        print(render(report))

    return 2 if report["findings"] else 0


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/memory_density_auditor.py (inlined — save as memory_density_auditor.py to run)

```python
#!/usr/bin/env python3
"""Audit what a memory store actually holds: facts, skills, or logs.

Microsoft's PlugMem starts from a result that should unsettle anyone adding
memory to an agent: giving it more raw memory can make it worse. History piles
up, retrieval drowns, and the agent burns attention wading through transcripts
for the one line that mattered. The fix borrows from human memory -- we do not
replay events, we keep the facts and the skills we pulled out of them.

This tool classifies every record in a memory store as FACT, SKILL, or LOG,
finds near-duplicates, flags staleness, and scores knowledge density: how much
decision-relevant material there is per 1,000 tokens of context it costs.

It runs on either shape of memory:
  --dir   a directory of markdown/text memory files (CLAUDE.md, a wiki vault,
          agent memory files) -- records are split on markdown headings
  --jsonl a JSONL file of records, one object per line with a "text" field

Deterministic classification by lexical signal. No LLM calls, no network,
stdlib only. Classification is a triage aid, not ground truth -- it is tuned to
over-report LOG, because storing a log you thought was a fact is the failure
mode this tool exists to catch.

Exit codes:
    0  store is knowledge-dense
    2  actionable finding (log-heavy, duplicate-bloated, or stale)
    3  invalid input
"""

import argparse
import json
import os
import re
import sys
from datetime import datetime, timezone

# Above this share of LOG records, the store is replaying events rather than
# keeping the knowledge extracted from them.
LOG_HEAVY_SHARE = 0.35

# Above this share of near-duplicate records, retrieval is competing with itself.
DUPLICATE_SHARE = 0.15

# Above this share of signal-less narrative records, the store is documentation
# rather than retrievable memory.
PROSE_HEAVY_SHARE = 0.40

# Jaccard similarity over word shingles at which two records are near-duplicates.
DUPLICATE_THRESHOLD = 0.75

SHINGLE_SIZE = 3

# A heading whose body is shorter than this is a section marker, not a record.
MIN_RECORD_WORDS = 3

# Records shorter than this are excluded from duplicate comparison. Two short
# fragments share shingle sets trivially, which produces 1.00 "duplicates"
# between unrelated files.
MIN_DUPLICATE_WORDS = 20

# Duplicate detection is O(n^2) pairwise. Above this many eligible records the
# scan is capped -- and the number skipped is reported, never dropped silently.
MAX_DUPLICATE_SCAN = 2000

# Records whose newest date is older than this are candidates for review.
DEFAULT_STALE_DAYS = 180

TEXT_SUFFIXES = {".md", ".markdown", ".txt", ".mdx"}

# --- classification signals ------------------------------------------------

LOG_PATTERNS = [
    re.compile(r"^\s*(user|assistant|human|ai|system)\s*:", re.IGNORECASE | re.M),
    re.compile(r"^\s*\[?\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}", re.M),
    re.compile(r"\b(session|conversation|transcript|chat log)\b", re.IGNORECASE),
    re.compile(
        r"\b(then (?:i|we|the user)|(?:i|we) (?:ran|tried|asked|noticed|said)"
        r"|the user (?:said|asked|wanted|reported))\b",
        re.IGNORECASE,
    ),
    re.compile(r"\bon \w+ \d{1,2}(?:st|nd|rd|th)?,? \d{4}\b", re.IGNORECASE),
]

SKILL_PATTERNS = [
    re.compile(r"^\s*\d+[.)]\s+\S", re.M),  # numbered procedure
    re.compile(
        r"\b(always|never|must|should|prefer|avoid|do not|don't)\b", re.IGNORECASE
    ),
    re.compile(r"\bto\s+\w+,\s+(?:use|run|call|set|add|check)\b", re.IGNORECASE),
    re.compile(
        r"^\s*(use|run|call|set|add|check|prefer|avoid|install|configure|deploy)\b",
        re.IGNORECASE | re.M,
    ),
    re.compile(r"\b(workflow|procedure|steps?|recipe|playbook|how to)\b", re.IGNORECASE),
]

FACT_PATTERNS = [
    re.compile(
        r"\b\w+\s+(?:is|are|was|were|uses|runs on|lives in|owns|has|equals)\s+\S",
        re.IGNORECASE,
    ),
    re.compile(r"^\s*[-*]\s*\*?\*?[\w ./-]+\*?\*?\s*[:=]\s*\S", re.M),  # key: value
    re.compile(r"\b(version|endpoint|port|repo|owner|deadline|budget)\b", re.IGNORECASE),
]

# Phrases whose truth depends on when they were written.
VOLATILE_PATTERNS = [
    re.compile(
        r"\b(currently|right now|at the moment|as of (?:today|now)|this (?:week|month|quarter|sprint)"
        r"|for now|temporarily|at present|these days|nowadays)\b",
        re.IGNORECASE,
    ),
    re.compile(r"\b(latest|newest|most recent|upcoming|soon|next release)\b", re.IGNORECASE),
]

DATE_PATTERN = re.compile(r"\b(\d{4})-(\d{2})-(\d{2})\b")

WORD_PATTERN = re.compile(r"[a-z0-9]+")


def _fail(message: str) -> None:
    print(f"error: {message}", file=sys.stderr)
    raise SystemExit(3)


def _plural(count: int, noun: str) -> str:
    return f"{count} {noun}" if count == 1 else f"{count} {noun}s"


def estimate_tokens(text: str) -> int:
    """Rough token estimate. Deliberately crude -- ~4 chars per token."""
    return max(1, len(text) // 4)


def _mask_code_fences(text: str) -> str:
    """Blank out fenced code bodies so '# comment' inside them is not a heading.

    Same length is preserved, so offsets into the masked copy still index the
    original text correctly.
    """
    masked = list(text)
    fence = re.compile(r"^[ \t]*(`{3,}|~{3,})", re.M)
    positions = [match.start() for match in fence.finditer(text)]
    for index in range(0, len(positions) - 1, 2):
        start, end = positions[index], positions[index + 1]
        for offset in range(start, min(end, len(masked))):
            if masked[offset] != "\n":
                masked[offset] = " "
    return "".join(masked)


def split_records(text: str, source: str) -> list[dict]:
    """Split a document into records on markdown headings, else blank lines."""
    records = []
    heading = re.compile(r"^(#{1,6})\s+(.*)$", re.M)
    # Detect headings on a code-masked copy, but slice bodies from the original.
    matches = list(heading.finditer(_mask_code_fences(text)))

    if len(matches) >= 2:
        for index, match in enumerate(matches):
            start = match.end()
            end = matches[index + 1].start() if index + 1 < len(matches) else len(text)
            body = text[start:end].strip()
            # A heading with a near-empty body is a section marker, not a
            # memory record. Admitting it would inflate every count below.
            if len(body.split()) >= MIN_RECORD_WORDS:
                records.append(
                    {
                        "source": source,
                        "title": match.group(2).strip(),
                        "text": body,
                    }
                )
        return records

    for block in re.split(r"\n\s*\n", text):
        block = block.strip()
        if len(block) >= 40:
            records.append({"source": source, "title": "", "text": block})
    return records


def _score(patterns: list, text: str) -> int:
    return sum(1 for pattern in patterns if pattern.search(text))


def classify(text: str) -> tuple[str, dict]:
    """Classify a record as LOG, SKILL, FACT, or PROSE with its signal counts.

    A record is only called LOG when it carries a positive event signal.
    Records with no signal at all are PROSE, not LOG -- narrative documentation
    is neither an event log nor a retrievable fact, and calling it LOG would
    fire the log-heavy finding on every prose-shaped store.
    """
    signals = {
        "log": _score(LOG_PATTERNS, text),
        "skill": _score(SKILL_PATTERNS, text),
        "fact": _score(FACT_PATTERNS, text),
    }
    # LOG wins ties: mistaking an event for knowledge is the costly direction.
    if signals["log"] > 0 and signals["log"] >= max(signals["skill"], signals["fact"]):
        return "LOG", signals
    if signals["skill"] > signals["fact"]:
        return "SKILL", signals
    if signals["fact"] > 0:
        return "FACT", signals
    return "PROSE", signals


def shingles(text: str) -> set:
    words = WORD_PATTERN.findall(text.lower())
    if len(words) < SHINGLE_SIZE:
        return {" ".join(words)} if words else set()
    return {
        " ".join(words[i : i + SHINGLE_SIZE])
        for i in range(len(words) - SHINGLE_SIZE + 1)
    }


def jaccard(left: set, right: set) -> float:
    if not left or not right:
        return 0.0
    intersection = len(left & right)
    union = len(left | right)
    return intersection / union if union else 0.0


def find_duplicates(records):
    """Pairwise near-duplicate detection over word shingles.

    Returns (pairs, participants, redundant, scanned, skipped).

    Two distinct counts, because they answer different questions and reporting
    one under the other's name is misleading:

      participants -- records having at least one near-duplicate. BOTH members
                      of a matching pair count. This is what "N records have a
                      near-duplicate" means, and it drives duplicate_share.
      redundant    -- copies that could actually be deleted: participants minus
                      one survivor per connected cluster. For a cluster of k
                      mutually-duplicate records this is k-1, not k.

    Clusters are resolved with union-find rather than by counting pair
    endpoints: a 3-record cluster produces pairs (i,j), (i,k), (j,k), so any
    endpoint-counting shortcut gets the redundant count wrong.
    """
    fingerprints = [shingles(record["text"]) for record in records]
    # Only records long enough to have a meaningful fingerprint are compared;
    # short fragments share shingle sets trivially.
    eligible_ix = [
        i
        for i, record in enumerate(records)
        if len(record["text"].split()) >= MIN_DUPLICATE_WORDS
    ]

    # Comparison is O(n^2). Cap it, and report the cap rather than truncating
    # silently -- a quiet cap reads as "no duplicates found".
    skipped = 0
    if len(eligible_ix) > MAX_DUPLICATE_SCAN:
        skipped = len(eligible_ix) - MAX_DUPLICATE_SCAN
        eligible_ix = eligible_ix[:MAX_DUPLICATE_SCAN]

    parent = {i: i for i in eligible_ix}

    def find(x):
        while parent[x] != x:
            parent[x] = parent[parent[x]]
            x = parent[x]
        return x

    def union(a, b):
        ra, rb = find(a), find(b)
        if ra != rb:
            parent[rb] = ra

    pairs = []
    participants = set()
    for pos, i in enumerate(eligible_ix):
        for j in eligible_ix[pos + 1 :]:
            score = jaccard(fingerprints[i], fingerprints[j])
            if score >= DUPLICATE_THRESHOLD:
                pairs.append(
                    {
                        "similarity": round(score, 3),
                        "a": {
                            "source": records[i]["source"],
                            "title": records[i].get("title", ""),
                        },
                        "b": {
                            "source": records[j]["source"],
                            "title": records[j].get("title", ""),
                        },
                    }
                )
                participants.add(i)
                participants.add(j)
                union(i, j)

    clusters = {find(i) for i in participants}
    redundant = len(participants) - len(clusters)
    return pairs, len(participants), redundant, len(eligible_ix), skipped


def newest_date(text: str):
    newest = None
    for match in DATE_PATTERN.finditer(text):
        try:
            found = datetime(
                int(match.group(1)),
                int(match.group(2)),
                int(match.group(3)),
                tzinfo=timezone.utc,
            )
        except ValueError:
            continue
        if newest is None or found > newest:
            newest = found
    return newest


def load_records(args) -> list[dict]:
    records = []
    if args.jsonl:
        try:
            with open(args.jsonl, "r", encoding="utf-8") as handle:
                for number, line in enumerate(handle, start=1):
                    line = line.strip()
                    if not line:
                        continue
                    try:
                        payload = json.loads(line)
                    except json.JSONDecodeError as exc:
                        _fail(f"{args.jsonl}:{number} is not valid JSON: {exc}")
                    if not isinstance(payload, dict) or "text" not in payload:
                        _fail(f"{args.jsonl}:{number} must be an object with a 'text' field")
                    records.append(
                        {
                            "source": payload.get("source", f"{args.jsonl}:{number}"),
                            "title": payload.get("title", ""),
                            "text": str(payload["text"]),
                        }
                    )
        except FileNotFoundError:
            _fail(f"jsonl file not found: {args.jsonl}")
        return records

    if not os.path.isdir(args.dir):
        _fail(f"not a directory: {args.dir}")
    for root, dirnames, filenames in os.walk(args.dir):
        dirnames[:] = [d for d in dirnames if not d.startswith(".")]
        for filename in sorted(filenames):
            if os.path.splitext(filename)[1].lower() not in TEXT_SUFFIXES:
                continue
            path = os.path.join(root, filename)
            try:
                with open(path, "r", encoding="utf-8", errors="replace") as handle:
                    content = handle.read()
            except OSError:
                continue
            relative = os.path.relpath(path, args.dir)
            records.extend(split_records(content, relative))
    return records


def audit(records: list[dict], stale_days: int) -> dict:
    if not records:
        _fail("no records found -- check the path, or that files are .md/.txt")

    now = datetime.now(timezone.utc)
    counts = {"FACT": 0, "SKILL": 0, "LOG": 0, "PROSE": 0}
    total_tokens = 0
    stale = []
    volatile = []

    for record in records:
        kind, signals = classify(record["text"])
        record["kind"] = kind
        record["signals"] = signals
        tokens = estimate_tokens(record["text"])
        record["tokens"] = tokens
        counts[kind] += 1
        total_tokens += tokens

        found = newest_date(record["text"])
        if found is not None:
            age = (now - found).days
            record["age_days"] = age
            if age > stale_days:
                stale.append(
                    {
                        "source": record["source"],
                        "title": record.get("title", ""),
                        "age_days": age,
                    }
                )
        if any(pattern.search(record["text"]) for pattern in VOLATILE_PATTERNS):
            volatile.append(
                {
                    "source": record["source"],
                    "title": record.get("title", ""),
                    "why": "contains time-relative wording that rots silently",
                }
            )

    (
        duplicate_pairs,
        duplicate_records,
        redundant_copies,
        scanned,
        skipped,
    ) = find_duplicates(records)
    total = len(records)
    knowledge = counts["FACT"] + counts["SKILL"]
    log_share = counts["LOG"] / total
    duplicate_share = duplicate_records / total
    density = knowledge / (total_tokens / 1000.0) if total_tokens else 0.0

    findings = []
    if log_share > LOG_HEAVY_SHARE:
        findings.append(
            {
                "code": "LOG_HEAVY",
                "severity": "high",
                "detail": (
                    f"{counts['LOG']}/{total} records ({log_share:.0%}) read as "
                    "event logs rather than facts or skills."
                ),
                "action": (
                    "Extract the facts and skills out of these transcripts, "
                    "then drop the transcripts. Storing the event is what makes "
                    "retrieval drown."
                ),
            }
        )
    if duplicate_share > DUPLICATE_SHARE:
        findings.append(
            {
                "code": "DUPLICATE_BLOATED",
                "severity": "high",
                "detail": (
                    f"{duplicate_records}/{total} records ({duplicate_share:.0%}) "
                    f"have a near-duplicate at >= {DUPLICATE_THRESHOLD:.0%} "
                    f"similarity; {redundant_copies} of them are redundant "
                    "copies that could be deleted."
                ),
                "action": (
                    "Dedup at write time. Duplicates do not just waste tokens -- "
                    "they let a stale copy outrank a corrected one."
                ),
            }
        )
    if stale:
        findings.append(
            {
                "code": "STALE_RECORDS",
                "severity": "medium",
                "detail": (
                    f"{len(stale)} records carry a date older than {stale_days} "
                    "days."
                ),
                "action": "Re-verify or expire them. A memory that was true is still wrong.",
            }
        )
    prose_share = counts["PROSE"] / total
    if prose_share > PROSE_HEAVY_SHARE:
        findings.append(
            {
                "code": "PROSE_HEAVY",
                "severity": "medium",
                "detail": (
                    f"{counts['PROSE']}/{total} records ({prose_share:.0%}) carry "
                    "no fact, skill, or event signal -- they read as narrative "
                    "documentation."
                ),
                "action": (
                    "Prose is what a human re-reads, not what an agent "
                    "retrieves. Distill each block into the fact or the skill "
                    "it is trying to convey, or move it out of the memory "
                    "store and into docs."
                ),
            }
        )

    if volatile:
        findings.append(
            {
                "code": "VOLATILE_WORDING",
                "severity": "medium",
                "detail": (
                    f"{_plural(len(volatile), 'record')} "
                    f"{'uses' if len(volatile) == 1 else 'use'} time-relative "
                    "wording ('currently', 'latest') that becomes false without "
                    "editing."
                ),
                "action": (
                    "Rewrite with an explicit date or version, so staleness is "
                    "detectable instead of invisible."
                ),
            }
        )

    if any(f["severity"] == "high" for f in findings):
        verdict = "LOG-HEAVY" if log_share > LOG_HEAVY_SHARE else "DUPLICATE-BLOATED"
    elif prose_share > PROSE_HEAVY_SHARE:
        verdict = "PROSE-HEAVY"
    elif findings:
        verdict = "NEEDS-MAINTENANCE"
    else:
        verdict = "KNOWLEDGE-DENSE"

    return {
        "verdict": verdict,
        "totals": {
            "records": total,
            "estimated_tokens": total_tokens,
            "fact": counts["FACT"],
            "skill": counts["SKILL"],
            "log": counts["LOG"],
            "prose": counts["PROSE"],
            "log_share": round(log_share, 4),
            "prose_share": round(prose_share, 4),
        },
        "density": {
            "knowledge_records_per_1k_tokens": round(density, 3),
            "note": (
                "Optimize decision-relevant information per token of context "
                "it costs, not how much you managed to store."
            ),
        },
        "duplicates": {
            "records_with_a_duplicate": duplicate_records,
            "redundant_copies": redundant_copies,
            "share": round(duplicate_share, 4),
            "scanned": scanned,
            "skipped_over_scan_cap": skipped,
            "pairs": duplicate_pairs[:20],
            "pairs_truncated": max(0, len(duplicate_pairs) - 20),
        },
        "stale_records": stale[:20],
        "volatile_records": volatile[:20],
        "findings": findings,
    }


def render(report: dict) -> str:
    lines = []
    totals = report["totals"]
    lines.append("MEMORY DENSITY AUDIT")
    lines.append("=" * 68)
    lines.append(f"VERDICT: {report['verdict']}")
    lines.append("")
    lines.append("What the store actually holds")
    lines.append("-" * 68)
    lines.append(f"  records            {totals['records']}")
    lines.append(f"  estimated tokens   {totals['estimated_tokens']:,}")
    lines.append(f"  FACT               {totals['fact']}")
    lines.append(f"  SKILL              {totals['skill']}")
    lines.append(
        f"  LOG                {totals['log']}  ({totals['log_share']:.0%} of records)"
    )
    lines.append(
        f"  PROSE              {totals['prose']}  "
        f"({totals['prose_share']:.0%} of records, no signal either way)"
    )
    lines.append("")
    lines.append(
        f"Knowledge density: "
        f"{report['density']['knowledge_records_per_1k_tokens']} "
        "fact-or-skill records per 1k tokens"
    )
    lines.append("")

    duplicates = report["duplicates"]
    if duplicates["records_with_a_duplicate"]:
        lines.append(
            f"Near-duplicates: "
            f"{_plural(duplicates['records_with_a_duplicate'], 'record')} "
            f"({duplicates['share']:.0%}), of which "
            f"{duplicates['redundant_copies']} redundant"
        )
        for pair in duplicates["pairs"][:5]:
            left = f"{pair['a']['source']} {pair['a']['title']}".strip()
            right = f"{pair['b']['source']} {pair['b']['title']}".strip()
            lines.append(f"  {pair['similarity']:.2f}  {left}  <->  {right}")
        if duplicates["pairs_truncated"]:
            lines.append(f"  ... {duplicates['pairs_truncated']} more pairs")
        if duplicates["skipped_over_scan_cap"]:
            lines.append(
                f"  NOTE: {duplicates['skipped_over_scan_cap']} eligible records "
                f"were not scanned (cap {MAX_DUPLICATE_SCAN}); duplicate counts "
                "are a lower bound."
            )
        lines.append("")

    if report["findings"]:
        lines.append(f"Findings ({len(report['findings'])})")
        lines.append("-" * 68)
        for finding in report["findings"]:
            lines.append(f"  [{finding['severity'].upper()}] {finding['code']}")
            lines.append(f"    {finding['detail']}")
            lines.append(f"    -> {finding['action']}")
            lines.append("")
    else:
        lines.append("No findings. This store is holding knowledge, not history.")
        lines.append("")

    return "\n".join(lines)


SAMPLE_RECORDS = [
    {
        "source": "sample/onboarding.md",
        "title": "Deploy procedure",
        "text": (
            "To deploy the api service, run `make release` from main. Always "
            "wait for the migration job to report green before promoting. "
            "Never deploy on a Friday after 16:00 UTC.\n"
            "1. Tag the release\n2. Run the migration\n3. Promote"
        ),
    },
    {
        "source": "sample/infra.md",
        "title": "Service ownership",
        "text": (
            "The billing service is owned by the payments team. Its production "
            "endpoint is https://api.internal/billing and it runs on port 8443. "
            "Repo: org/billing-service."
        ),
    },
    {
        "source": "sample/session-2024-01-14.md",
        "title": "Debugging session",
        "text": (
            "2024-01-14 09:12 User: the billing job is failing again\n"
            "Assistant: let me look at the logs\n"
            "Then I ran the migration by hand and it worked. The user said "
            "they would file a ticket about it later."
        ),
    },
    {
        "source": "sample/session-2024-02-02.md",
        "title": "Another debugging session",
        "text": (
            "2024-02-02 14:40 User: billing job failing\n"
            "Assistant: checking the logs now\n"
            "Then I ran the migration by hand and it worked. The user said "
            "they would file a ticket about it later."
        ),
    },
    {
        "source": "sample/stack.md",
        "title": "Current stack",
        "text": (
            "We are currently on Postgres 14 and the latest Redis. This is the "
            "most recent setup as of now."
        ),
    },
    {
        # The same fact written twice in two files -- the most common way a
        # memory store bloats, and the way a stale copy outranks a fixed one.
        "source": "sample/teams.md",
        "title": "Billing ownership",
        "text": (
            "The billing service is owned by the payments team. Its production "
            "endpoint is https://api.internal/billing and it runs on port 8443. "
            "Repo: org/billing-service."
        ),
    },
]


def main() -> int:
    parser = argparse.ArgumentParser(
        description=(
            "Classify memory records as FACT / SKILL / LOG, find near-duplicates "
            "and staleness, and score knowledge density."
        ),
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog=(
            "Examples:\n"
            "  memory_density_auditor.py --sample\n"
            "  memory_density_auditor.py --dir ~/.claude/memory\n"
            "  memory_density_auditor.py --jsonl records.jsonl --output json\n"
        ),
    )
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument("--dir", help="directory of markdown/text memory files")
    source.add_argument("--jsonl", help="JSONL file of records with a 'text' field")
    source.add_argument(
        "--sample",
        action="store_true",
        help="audit the built-in sample store (no input needed)",
    )
    parser.add_argument(
        "--stale-days",
        type=int,
        default=DEFAULT_STALE_DAYS,
        help=f"age in days past which a dated record is stale (default: {DEFAULT_STALE_DAYS})",
    )
    parser.add_argument(
        "--output",
        choices=["text", "json"],
        default="text",
        help="output format (default: text)",
    )
    args = parser.parse_args()

    if args.stale_days < 1:
        _fail("--stale-days must be >= 1")

    records = list(SAMPLE_RECORDS) if args.sample else load_records(args)
    report = audit(records, args.stale_days)

    if args.output == "json":
        print(json.dumps(report, indent=2))
    else:
        print(render(report))

    return 2 if report["findings"] else 0


if __name__ == "__main__":
    sys.exit(main())
```
