---
name: rust-anything
description: 'Port TypeScript/JavaScript, Python, C, Go, Ruby, Java, Kotlin, PHP,
  C# and PowerShell to Rust with the rust-anything CLI, from one hot function up to
  a whole app rewritten as a pure Rust app: profile, plan, bridge one unit at a time,
  record the original''s behavior, port, diff, bench, shadow and gate. Use when asked
  to rewrite, port or migrate code or an app to Rust, to plan such a migration, or
  to make slow code faster with Rust.'
---

# Rust Anything — port code to Rust, proven against the original

Source: Patria's fork `PatriaAWijaya/rust-anything` (fork of `erkamyaman/rust-anything`, MIT, v4.1.0). Local checkout: `~/workspace/rust-anything`. The verbatim upstream skill is `skills/rust-anything/SKILL.md` in the upstream repository at the pinned commit (see NOTICE.txt).

Prerequisite: the `rust-anything` CLI must be on PATH (installed from the local checkout or via `cargo install rust-anything`). If it is missing, follow the "not installed" path in this file.


# Migration to Rust with rust-anything

rust-anything gives you ground truth; you write the Rust. Port one unit at a time, even when the
goal is the whole app, and call a port done only when `gate` passes.

**Whole app to a pure Rust app** (the user wants the app rewritten in Rust, with the original kept
only as reference): read the "Whole app to a pure Rust app" section below first and follow it. It grills the user on
the decisions, researches the dependencies, records the whole app, puts a Rust front door in front
of the original, runs the steps below for every unit, then lifts the app to a standalone Rust
binary (or, for a library, one pure Rust crate). CLIs, HTTP servers and libraries.

Languages: TypeScript/JavaScript, Python, C, Go, Ruby, Java. The language is detected; `--lang`
overrides it. The steps are the same everywhere; only the bridge differs (napi-rs or wasm for
TS, PyO3, a C ABI, cgo, a magnus extension, JNI), and the original's callers keep their API.
For PHP: `analyze`, and for a whole app `app record`, `app replay` and
`app front-door` (CLIs, and servers run with `php -S 127.0.0.1:{port} router.php`); `bridge` does not
take PHP units yet, so tell the user before planning a PHP port past the front door. C# works
the same way: record a built app (`dotnet out/app.dll`, servers with
`--urls http://127.0.0.1:{port}`); `bridge` does not take C# units yet.

Tools: the `rust-anything` CLI, or the same steps as MCP tools (`rust-anything mcp`): `go`,
`profile`, `analyze`, `bridge`, `refresh`, `record`, `build`, `diff`, `bench`, `shadow`, `gate`,
`enable`, `disable`, `report`, and for a whole app `app_record`, `app_replay`, `app_front_door`, `app_wire`, `app_lift`.
If the MCP tools are not available, use the CLI; if `rust-anything` is not installed, ask the user
to install it (`cargo install rust-anything`) and run
`rust-anything setup`, then restart the agent. When a step fails because a runtime, the agent
setup or the MCP server is missing or out of date, run `rust-anything doctor`: it checks each one
and prints the command that fixes it.

## Only the slow part: `go`

When the user wants one slow command faster rather than a migration, `go` runs steps 0 to 5 for
the top hot function in one call:

```sh
rust-anything go -- python3 app.py          # profile, bridge, record, write rust/<fn>-rs/TASK.md
# port src/port.rs as TASK.md says (build, diff, gate), then the same command again:
rust-anything go -- python3 app.py          # build, diff, gate, and enable when all pass
```

It picks the outermost exported function of a portable unit that takes arguments, batched where
`profile` advises it (`--function` picks another), and records generated cases plus the calls the
workload makes. You are the agent: port only that function, and do not pass `--agent` (that hands
the port to another agent process). `go` switches the unit on only when every case matches, gate
passes and `bench` shows it is not slower as its callers call it; a `slower` stage names the
batch class to call from the loop or the caller to port with it. Report its stage and next step
to the user. `rust-anything report <crate>` then writes
`report/REPORT.md` and `report/card.svg` with measured numbers for the pull request.

## 0. Profile: find what is worth moving

When the goal is speed, measure before choosing anything:

```sh
rust-anything profile <repo> -- node bench.mjs      # or: python3 bench.py, ruby bench.rb,
                                                #     java -cp out Main, go test -run X -bench . ./pkg
```

It runs a real workload under the runtime's own profiler and lists hot functions with their
callers and advice. Go profiles only through `go test`; C is not supported (use `perf`).

- A small function called once per item is **not** worth porting alone: one call into Rust costs
  more than its work, and JITs (V8, the JVM, Go) run it in nanoseconds. Port it together with its
  callers, or batch it (step 2b). The advice line says which, with the exact command.
- Code that is already compiled (numba `@njit`, Cython, `@jax.jit`) runs as machine code: a Rust
  port gains little speed. `profile` lists it under "Already compiled" and says so in the advice of
  every hot function that calls it; tell the user before porting it for speed.
- If the user only wants a migration, skip to step 1.

## 1. Plan, then stop

```sh
rust-anything analyze <repo> -o plan.md        # people
rust-anything analyze <repo> --json            # you: schema rust-anything/analyze@1
```

- Present the `start_here` units (best first ports) and the order by package and wave.
- Call out `keep` units (UI, editor code: they stay in the source language), `blocked` units and
  their reason, and dependencies with fit `none` or `unknown`. Do not hand-roll a missing crate
  silently: flag it.
- **Wait for the user's approval of the plan and of the first unit.**

## 2. Port one unit

```sh
rust-anything bridge <repo> <unit-id>          # crate in <repo>/rust/<name>; never overwrites
rust-anything record <crate>                   # the original's behavior on edge-case inputs -> cases.jsonl
```

- If the original has tests, record their calls too: `record <crate> --from-tests -- npx jest`
  (TS/JS, any runner) or `-- pytest` (Python). Every call the suite makes to the unit's exported
  functions becomes a case; the source is restored afterwards. Exports that are not function
  declarations (`export const f = () => ...`) are listed as not captured.
- Add real-world inputs with `--inputs cases.jsonl` (`{"fn": name, "args": [...]}` per line) when
  the generated ones cannot reach the interesting paths (structured arguments, domain strings).
- TS that cannot run directly in Node (extensionless imports, path aliases): record from built
  output with `--module dist/x.mjs`, or pass `--node-arg=--import=tsx`.
- If the original has no tests, `record` is the characterization suite: keep `cases.jsonl`.

Write the port in `src/port.rs` only; `src/lib.rs` and the wrappers are generated. After changing
a signature in `port.rs`, run `rust-anything refresh <crate>`.

- Read each risk the plan lists for the unit, at its `file:line`, before writing code.
- String offsets: JS and Java index UTF-16 code units, Rust UTF-8 bytes: use `src/utf16.rs`.
- Errors: return `Err("TypeName: message")`; it becomes that exception in Python, Ruby and Java,
  and the `error` text in Go. In Python a built-in exception goes by its name; the original's own
  class by its dotted path, `Err("mypkg.errors.ParseError: message")`, which the bindings import.
  Inside `port.rs`, a small error enum is clearer; turn it into that string only in the exported
  function.
- Letters and digits: Rust's `char::is_alphanumeric` takes more than Java's
  `Character.isLetterOrDigit` (letters and decimal digits, per UTF-16 unit, so nothing beyond
  U+FFFF) or Python's `str.isalpha` (letters only). Match the original's rule by general category.
- Numbers in Python and Ruby: ints that the original passes through must come back as ints;
  in Python ports use `crate::pynum::Num` for int-or-float, not `serde_json::Value`.
- C: inputs recorded as `crash:` are undefined behavior; any result passes.
- C pointers: a byte pointer with a length parameter is `&[u8]` (or `&mut [u8]` when the
  function writes it), a pointer to one scalar is `Option<&mut T>`, and a returned pointer into
  a parameter is its offset (`Option<usize>`). In `--inputs`, give buffers as hex text (a number
  means that many zero bytes, `null` is `NULL`) and leave length parameters out; recorded
  results then hold the return value and what the function wrote. A struct of scalar fields
  passed or returned by value is a `#[repr(C)]` struct at the crate root (`crate::AVRational`),
  and an object of its fields in cases. A `char **` / `const char **` the function points into
  the first `char` string argument is `Option<&mut Option<usize>>` (the offset into it); in
  cases give the starting offset, `true` for a `NULL` start, or `null` for a `NULL` `**`.
  Contexts, other structs and other `**` stay blocked: bridge a small wrapper with plain
  arguments, and say so. Pass the
  project's build flags in `CFLAGS` (`-DHAVE_CONFIG_H`, `-I<root>`) when its sources need them.
- C strings: `const char *` is `Option<&[u8]>`, which costs a `strlen` per argument. Where that
  dominates (short-string helpers), type the parameter `Option<crate::CChars<'_>>` in `port.rs`
  and run `refresh`: the port reads the bytes as it goes (`next`, `peek`, `to_bytes`).
- Ordered maps and object keys: `indexmap` where order reaches output.
- Regex lookaround or backreferences: `fancy-regex`, not `regex`. Either way, `\w`, `\b`, `\d`
  and case-insensitive matching treat non-ASCII text differently from the source language's
  engine: passing the recorded cases is not enough. `record` adds regex traps (Turkish i, Kelvin
  sign, joiners, non-ASCII digits and spaces) to functions in files that use regexes; ask the user
  for real text the patterns see, record it with `--inputs`, and set `unicode(false)` or spell out
  ASCII classes (`[A-Za-z0-9_]`) where the original's `\w` is ASCII-only (JS without `u`, Java).
- No `unsafe`. If truly needed: minimal, isolated, with a `// SAFETY:` comment.
- Add Rust unit tests in `port.rs` for the cases you reason about. `cargo test` passing with no
  tests proves nothing: the recorded cases are the proof.
- To silence a lint, use `#[expect(lint, reason = "...")]`, not `#[allow]`, so it is flagged once
  it no longer applies.

## 2b. Batch a hot loop

For a function called over many items (search, scoring, formatting a list):

```sh
rust-anything bridge <repo> <unit> --batch fn:param    # or: rust-anything refresh <crate> --batch fn:param
```

This generates a class that takes the `param` values once and keeps them in Rust:
`new FnBatch(items)` (TS, Python, Java), `Mod::FnBatch.new(items)` (Ruby), `NewFnBatch(items)`
(Go). Per query, `run(<other args>)` returns every result as one array, and `rank(<other args>,
min)` returns the item indexes, best first. It runs on all cores, and errors are the original's.
Close the batch when done in Go and Java (finalizers are only a fallback).

- Make the caller build the batch once, not per query. Map returned indexes back to items with a
  plain loop; in JS, `Array.from(order, fn)` costs 20x more.
- To prepare items once (lowercase, masks, position tables), define `pub struct FnIndex` in
  `port.rs` with `new(items)` and `run(<other args>) -> Result<Vec<R>, String>`. It must give the
  same result as the function, item by item: test it against the function over every item.
- When ranking can skip work, give the index its own `rank(<other args>, min) -> Result<Vec<u32>,
  String>` (narrowing to the last query's matches as the user types, table lookups). It must
  match ranking the function's results: score high to low, ties in item order.
- A batch multiplies the port's per-item speed by the cores. Against compiled originals (Go,
  Java) the port itself must be fast: handle ASCII without Unicode tables, build each result in one
  pre-sized `String`, avoid intermediate copies. Keep `diff` passing.
- Items and other arguments: numbers, booleans and strings (Ruby: any value); results: numbers,
  booleans or strings. Not for C.
- Batch crates allocate with mimalloc, which is built from C. Pass `--allocator rusty_alloc` to
  `bridge` if the target has no C compiler.

## 3. Prove it

```sh
rust-anything build <crate>
rust-anything diff <crate>                     # must be N/N
rust-anything bench <crate>                    # original vs Rust, bridge included, with a verdict
```

A mismatch is a behavior difference: fix the port, never the recording. If the difference is
intended (the user wants the port to fix a bug of the original), ask the user first, then add one
line per case to `<crate>/known-diffs.jsonl`: `{"fn", "args", "actual", "reason"}`, with `fn`,
`args` and `actual` copied from `diff --json`. That case then passes only with exactly that result,
and `gate` fails once it no longer differs, so remove the line then. If `gate` says the recording
is stale, the original changed: record again before porting further. After pulling upstream
changes, run `rust-anything map` (the `map` tool): every port marked changed needs `record`, then
`diff`, and the new mismatches are what changed upstream.

When `diff` says the port is stalled (its `trend.stalled`: three changes to `port.rs` in a row
gained no matching case), stop editing. Show the user the remaining mismatches and ask: they may
know the rule you are missing, or decide to keep those functions in the original for now. Each
failed `gate` check carries a `fix`: run that first.

Numeric code (physics, statistics, graphics) rarely gives bit-identical floats once ported:
operation order, fused multiply-add and the math library differ. When the user accepts that,
record with `--float-tolerance 1e-9` (their number): floats then match within that share of the
larger value (absolute below 1), and `diff` and `gate` use it. Integers, strings and the same
value written differently (`3` and `3.0`) still must match exactly. Never widen a tolerance to make
a mismatch go away: a difference beyond it is a bug in the port.

Follow `bench`'s verdict: ship, keep the slower functions in the source language, or port a
bigger unit (batch or include the callers). Do not ship a port that makes callers slower without
saying so.

## 4. Ship it safely

```sh
rust-anything shadow <crate>                   # drop-in with the original's API
```

Load the shadow where the app loaded the original. `RUST_ANYTHING_MODE=shadow` (default) returns the
original's results and reports Rust mismatches; `new` switches to Rust; `old` turns Rust off.
The public API does not change.

For TS/JS, Python and PowerShell, `rust-anything enable <crate>` switches a gated unit on in place instead: one
marked block in the original files rebinds its functions to Rust for every caller.
`rust-anything disable <crate>` removes it byte for byte; `RUST_ANYTHING_UNIT_<NAME>=original`
runs the original for one run. Ask the user before enabling: it edits their source files.

## 5. Done means gate passes

```sh
rust-anything gate <crate>
```

fmt, clippy with warnings as errors, cargo tests, `unsafe` only with SAFETY comments, nothing
`unimplemented!`, every place the original fails on purpose (`throw`, `raise`, an `error` result)
reached by a recorded failing case (add one with `record --inputs` when gate names it), no
`unwrap`, `expect` or `panic!` in a function whose original returns an error (return `Err`; for a
state the original also treats as impossible, a `// INFALLIBLE: <why>` comment), the port at most
3x the original's lines plus 50 for imports and signatures (over that, use the crates `analyze` lists and fold repeated code), the
module builds, every export present, every recorded case matches. A Rust panic never matches a
recorded error: return `Err` where the original throws.

Then report to the user, and **wait for their go-ahead before the next unit**:

- what changed (files, functions, bridge, batches),
- gate output, diff counts and bench numbers,
- behavior differences or risks left (e.g. error messages differ, a napi `String` refuses lone
  surrogates), and what is left in the plan.

## Whole app to a pure Rust app

The goal: a standalone Rust app that does what the original does, with the original kept only as
reference. The app stays runnable at every step: a Rust **front door** owns the entry point early
and hands whatever is not ported yet to the original, units move to Rust one at a time through
steps 1 to 5 above, and the **lift** at the end removes the fallback. The user
makes the decisions; you find the facts.

Everything you write for the port lives in `<repo>/rust/`: `MAP.md`, `DECISIONS.md`,
`GLOSSARY.md`, `HANDOFF.md`, `research/`, `app-cases/`, the unit crates, and the `app/` crate.
Why this shape, with sources:
https://github.com/erkamyaman/rust-anything/blob/main/docs/research/whole-app-port.md

## The map

A whole-app port outlasts one session, so `rust/MAP.md` carries it between sessions: the goal,
an index of the ADRs in `DECISIONS.md`, every unit of the plan with its state (`open`,
`claimed by <session> <date>`, `done`), open questions, and what is out of scope. Write it after
the grilling and keep it current; it points to the other files and never copies them.

A session **claims** one unit in the map before it starts, ports that unit, and marks it `done`
with its gate and replay results. A claimed unit belongs to its session: pick another. A new
session starts by reading `MAP.md`, then `HANDOFF.md` when there is one.

`rust-anything map --write` generates `rust/PORT_MAP.md` from the crates themselves: functions in
Rust and kept in the original, cases, last `diff`, glue that still falls back, units not ported,
and ports whose original changed upstream. Run it at each checkpoint and check `MAP.md` against
it; the generated file is the measured state, `MAP.md` is the plan and the claims.

## 1. Grill the user

Interview the user until every decision the port depends on is settled. Map them as a **design
tree**: each decision branches into the ones that hang off it. Ask in **rounds**: a round is the
whole **frontier**, every decision whose prerequisites are already settled. Number each question,
give your recommended answer, and word it so "yes" accepts the recommendation:

```
❓ **Q1** - **<title>**: <question, with the choices>

➡️ <recommended answer>
```

Wait for the answers, recompute the frontier, ask the next round. A question that depends on
another open question waits for a later round.

Facts are yours to find, never the user's: run `analyze --whole-app` and `profile`, read the code,
and send subagents for the rest. `analyze --whole-app` gives the shape and entry points, every
dependency with its crate and fit, the pieces in port order, and a numbered list of decisions with
a recommended answer (keep units, blocked units, dependencies with no or partial crate, tangled
units): start the tree from them. Questions downstream of a running lookup wait; ask the rest now.

Seed branches (the tree grows from the answers):

- **Shape**: CLI, HTTP server, worker, library, desktop or UI app. Which entry points.
- **Scope**: every feature, or drop dead and deprecated ones. `keep` units (UI, editor code):
  their Rust replacement, or the part that stays outside Rust.
- **Equivalence bar**: byte-for-byte output, or equal after normalizing (key order, float
  formatting, whitespace, error text). Exit codes, error messages, log lines. For numeric code, a
  float tolerance (`--float-tolerance` on `record` and `app record`, e.g. `1e-9`), or the same
  state after N steps.
- **Compatibility**: config files, environment variables, on-disk and wire formats, CLI flags,
  HTTP routes and status codes that must stay the same.
- **Dependencies**: a Rust crate for every external dependency the plan lists, most of all fit
  `none` or `unknown`. Async runtime, HTTP framework, database layer.
- **Targets**: platforms, minimum Rust version, packaging, binary size or speed goals.
- **Checkpoints**: when you stop for the user's go-ahead (default: after each wave of the plan).
- **Cutover**: switch at once, or run the Rust app beside the original first.

Done when the frontier is empty and the user confirms you share one understanding. Write every
decision to `rust/DECISIONS.md` as a short ADR, one section each, numbered in order and never
renumbered; it is the source of truth for the rest of the port:

```
## ADR-007: Keep the config file format
Status: accepted (2026-11-16)   (later: superseded by ADR-012)
Context: <the facts that forced the choice>
Decision: <what we do>
Consequences: <what it rules in and out>
```

A changed decision gets a new ADR that supersedes the old one. Start `rust/GLOSSARY.md` beside it:
each of the original's domain terms, its meaning, and its name in Rust (type, module, function),
so every unit names the same thing the same way. Add to it as units bring new terms.

## 2. Research, in the background

For each dependency and framework decision, and each risk the plan flags as `high`, send a
background subagent to research it against **primary sources** only: the source library's own
docs and code, docs.rs, the crate's repository, language specs. Each writes one file,
`rust/research/<topic>.md`, citing the source of every claim and listing the semantic traps it
found.

Keep working while they read: only units that depend on a pending topic wait for it. Read a
topic's file before porting any unit it covers.

## 3. Record the whole app

Capture what the app does from the outside, so every later build is held to it:

- **CLI**: arguments, stdin and environment in; stdout, stderr, exit code and files written out.
- **HTTP server**: requests in; status, headers that matter and bodies out.
- **Library**: the public API, through `rust-anything record` on each unit: there is no process
  to replay, so skip `app record`; the units' recorded cases are the proof.

Inputs: the app's tests, examples and real workloads, its error paths (bad input, missing files,
failed calls), and the semantic traps: non-ASCII and emoji strings, negative division and
modulo, integer overflow, large and tiny floats, map and set order, regex lookaround.

Run the original twice on every case. Where its own runs disagree, the difference is **noise**,
and `app record` sorts it into three kinds, each listed by case:

- `values`: parts of lines changed (timestamps, ids). They became `[..]` wildcards.
- `order`: the same lines in another order (hash maps, concurrency). Replay compares them in any
  order, but the port must produce exactly those lines.
- `lines`: a different number of lines. That stretch became `...`, which matches anything.

Never accept noise silently: an `order` or `lines` case is exactly the behavior that can change
for real in a port. Ask the user about each one in the grilling (is the order part of the
contract? should the output be sorted?), and narrow a `lines` wildcard by hand, or with an input
that makes the output stable, where you can. Normalize noise in the case, never in the port.
`rust-anything app record <repo> -- <command that runs the original>` does all of this: the
app's documented examples, `--inputs` for the tests, workloads and error paths you collect, the
traps, two runs, `--normalize` for named noise. A CLI's cases are trycmd files in
`rust/app-cases/`. For a server add `--http`: the command starts it, taking its port from `PORT`
or `{port}` (`--port` if it is fixed), and requests come from `curl` lines in its docs and
`--inputs` (`{"method", "path", "headers", "body"}`), stored in `rust/app-cases/http/`. If the
app sends email, calls webhooks or APIs, or writes a database, record those too: `--effects
http,smtp` (and `--effect-env VAR=KIND` for its own URL or mail settings), `--db-reset` and
`--db-dump` for the database. Ask the user for the reset and dump commands when the database is
not a local file. Then `rust-anything app replay <repo>`: the original must pass 100%.

## 4. Build the front door

Create `rust/app`, which owns the entry point from now on, with the argument parser, config
loading and server setup from `DECISIONS.md`. Everything it does not handle yet falls back to the
original:

- **CLI**: run the original with the same arguments, stdin and environment, and pass its output
  and exit code through.
- **HTTP server**: proxy every route not ported yet to the original server.
- **Library**: a Rust crate with the public API; the original package keeps its callers and
  reaches each unit's Rust through the unit's shadow drop-in.

`rust-anything app front-door <repo>` scaffolds it and replays it: for a CLI a clap parser from
the recorded commands and flags, for a server an axum app that starts the original on a port of
its own and proxies to it, for a library (no `main`, no server, or `--library`) a library crate
that lists every unit's exports. `replay` against the front door must match 100% before any unit
moves. Count the fallbacks: the **fallback rate** is the share of cases (for a library, of public
exports) the original still answers, and it only goes down. The code in `rust/app` is yours once
scaffolded: `front-door` never overwrites it.

## 5. Port every unit

Follow the plan's waves, lowest first, so every unit's dependencies are already Rust; take a
tangled core in one large piece rather than writing glue around it. Claim the unit in `MAP.md`.
Each unit goes through steps 1 to 5 above, then:

1. Wire the unit into the front door, and stop falling back for what it covers:
   `rust-anything app wire <repo> <unit> --command <name>` (the app's own name as the command
   takes argv that names no command: no arguments, unknown commands). For a server,
   `--route 'GET /users/{id}'` (axum syntax; `/path` for any method, `*` for every route no
   other unit answers). Write the glue in `rust/app/src/units/<unit>.rs` (read the arguments or
   the request, call `<crate>::port`, answer what the original answers: output and exit code, or
   status, headers and body), then run `app wire <repo> <unit>` again. For a library,
   `app wire <repo> <unit crate>` with no command or route: the unit's exports become a module of
   `rust/app`, and `wire` writes the unit's shadow; change the original package to import the
   shadow in place of the unit, so its callers reach the Rust.
2. `wire` replays: 100% again, and a lower fallback rate.
3. Keep the **kill switch** `wire` adds: `RUST_ANYTHING_UNIT_<NAME>=original` sends the unit back
   to the original, until the lift (a C library's shadow switches at build time instead).

When `replay` goes red, fix one case at a time: `rust-anything app replay <repo> --build <build>
--case <name>` reruns only the case the report names (a library: only that unit), in seconds and
the same way every time. Read its diff, form one hypothesis, change the port, rerun that case
until it is green, then run the full `replay` so the fix broke nothing else.

Units in one wave do not depend on each other, so a wave can go **in parallel**: you coordinate,
and give each unit to its own subagent with the unit id, the `MAP.md` claim, and the files to read
(`DECISIONS.md`, `GLOSSARY.md`, the unit's research). Each runs steps 1 to 5 above and
returns its gate and diff results; you wire the units one at a time and replay after each. Turn
every mistake a subagent made into a rule for the next: an ADR, a glossary entry, or a test, so
the next unit cannot make it again.

Translate faithfully first, with the original's structure, types and error paths; make it
idiomatic only after `replay` passes, and run `replay` again. Where the original returns or throws
an error, return an error: `unwrap`, `expect` and `panic!` are for states the original also
treats as impossible, marked `// INFALLIBLE: <why>`; `gate` fails on any other in a function whose
original returns an error, and on an error path no recorded case reaches.

Stop at the checkpoints from `DECISIONS.md`, and report the units done, gate results, `replay`
results, the fallback rate and what is left. At each checkpoint, update `MAP.md` and write
`rust/HANDOFF.md` for a fresh session: where the port stands (fallback rate, the wave, the next
unit), what is in progress or broken, and links to `MAP.md`, the ADRs that matter now and the last
replay report, plus the skill to load next (this one). Point to files; copy nothing from them.

## 6. Lift to a pure Rust app

When the fallback rate is zero and every unit passes `gate`, run
`rust-anything app lift <repo>`. It refuses until both hold and lists every blocker (cases still
falling back, by name, or for a library the exports still only in the original; glue still a
stub; units failing gate). Then, on a copy first, it:

1. Deletes the fallback path and the kill switches.
2. Turns each unit crate into a plain library of `rust/app`: no `cdylib`, bindings, generated
   wrappers or shadows; `rust/app` calls `port.rs` through the glue (a library re-exports it).
3. Works the lift checklist: assets read at run time or asset folders not embedded (warnings to
   act on), every target in `DECISIONS.md` built or checked where it is installed, and
   `rust/app/tests/app_cases.rs`, which runs `rust/app-cases` with trycmd on `cargo test`, so CI
   runs replay with nothing but cargo (for a server, run `app replay --build <binary>` in CI;
   a library's cases ran through the bindings the lift removes, so turn the ones that matter
   into Rust tests). For a library it also lists files of the original that still import the
   shadows: point them back at the original's own modules, which stay as reference.
4. Runs fmt, clippy `-D warnings` and `cargo test` on every unit crate and on `rust/app`, then
   `replay` on the pure binary (a library: builds it as one crate, with every `port.rs` as it was
   when its cases matched).

Only when everything passes are the changes written back; a failure leaves the repo as it was
and names the copy to look at. Fix each `warn` line and each skipped target (packaging and
release are yours), then report them to the user.

## 7. Prove the app, then cut over

`app lift` ends with `replay` against the pure Rust app; run `rust-anything app replay <repo>
--build <path to the binary>` again after any change, and `cargo test` in `rust/app` in CI: every
case matches to the bar in `DECISIONS.md`. A library is proved before its lift: every unit's
`app replay` at 100%; after it, `cargo test` and the Rust tests you added. A mismatch is a bug in the port, never in the cases;
change a case only with the user's approval, and record why in `DECISIONS.md`.

After the lift, the Rust app no longer has to mirror the original's structure: the cases check
behavior at the app's edges, not its internals. Offer the user a reshape pass (merge units that
only existed because of the old layout, replace ported workarounds with idiomatic Rust, drop
indirection the bridge needed), one change at a time, with `app replay` passing after each.

Report to the user: replay results, gate results for every crate, speed against the original, and
every known behavior difference. The user decides the cutover. Leave the original in place as
reference until they say otherwise.

Do every cutover step you can yourself. For the steps only the user can do (deploys, DNS, secrets,
store listings, switching production traffic, retiring the original), write `rust/cutover.sh`: an
interactive bash script that walks them through one step at a time, says what to do and where,
waits for Enter, checks the result where a command can (the new binary answers, a health route is
up), and offers the way back at each step (the original kept beside the new app). Tell the user
to run it.
