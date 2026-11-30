---
name: "mcp-oauth-triage"
description: "Use when an MCP connector that used to authenticate now fails (tool calls 401 after a good token exchange, breaks after refresh, returns another account's data), before changing code. Classifies the fault with oauth_triage.py."
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `references/failure-classes.md`
- `references/verification-recipes.md`
- `assets/fixtures/binding_record.json`
- `assets/fixtures/clean_events.jsonl`
- `assets/fixtures/clean_record.json`
- `assets/fixtures/envelope_record.json`
- `assets/fixtures/expiry_record.json`
- `assets/fixtures/negative_cache_events.jsonl`
- `assets/fixtures/negative_cache_record.json`
- `assets/fixtures/rotation_events.jsonl`
- `assets/fixtures/rotation_record.json`
- `scripts/oauth_triage.py`
- `scripts/run_fixtures.py`
- `expected_outputs/verdicts.json`
- `examples/rotation-clobber-walkthrough.md`

Save the scripts together in one folder before running them.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.

- `README.md` — EXCLUDED: plugin README, not referenced by the skill text; not bundled.
- `hooks/hooks.json` — EXCLUDED: plugin/group hook harness (router manifest + shared router); BINDER has no Claude Code hook harness.
- `hooks/skill_router.py` — EXCLUDED: plugin/group hook harness (router manifest + shared router); BINDER has no Claude Code hook harness.
- `hooks/skill_routes.json` — EXCLUDED: plugin/group hook harness (router manifest + shared router); BINDER has no Claude Code hook harness.

References to other skills (paths starting with `../` or naming another skill) are left as written; they resolve to that skill's own staged file in the catalog.


# MCP OAuth Triage

**Tier:** POWERFUL · **Category:** Engineering · **Domain:** AI / Auth / Connectors

## Overview

An OAuth-backed MCP connector rarely fails at the exchange. It fails somewhere between storing what the
exchange returned and reading it back on the next call, so the visible symptom is a wall of 401s while
every dashboard says the connection is healthy.

The cost of guessing is high because five common faults share one symptom and need opposite fixes.
Rotating a client secret does nothing when the real fault is a writer and a reader disagreeing about
which key holds the token. Re-authenticating cures a poisoned auth cache for a day and hides the actual
defect. This skill exists to stop that guessing: collect three artifacts, run one classifier, fix the
class you actually have.

Use it **before** touching code, and again **before** declaring the fix done.

## When to Use

- A connector that authenticated yesterday returns 401 or 403 today with no configuration change.
- The token endpoint returns 200, but the first tool call after a refresh fails.
- Re-authenticating fixes the symptom, and the failure returns within one token lifetime.
- A multi-account install returns data belonging to the wrong account.
- A "needs auth" state persists after a successful login.
- A refresh loop hammers the token endpoint (429s, rotation churn) while the connector stays down.

Do not use this skill for first-time setup that never worked. That is a scopes, redirect URI, or client
registration problem, and it belongs with `mcp-server-builder`. This skill assumes a working state
existed and was lost.

## Features

One classifier covers five fault classes. Each row names the discriminator that separates it from its
neighbours, because the fixes are destructive to each other.

| Detector | Fires on | Confirmed by |
|---|---|---|
| Envelope check | token stored one level below where the reader looks | reader key list vs record key list |
| Expiry check | fractional TTL, zero sentinel, seconds/milliseconds confusion | failure gap equals token lifetime |
| Rotation check | more than one exchange per credential per window | stored refresh token vs last exchange result |
| Binding check | audience, issuer, or account-key mismatch | claims vs the surface's protected-resource metadata |
| Cache check | auth marker that survives a successful login | clearing the marker alone restores service |

The classifier also reports what it could not check, so a clean exit is read as "not proven broken"
rather than "proven working".

## Usage

```bash
# Classify from a record and a log
python3 the `scripts/oauth_triage.py` section below --token-file ./token.json --log ./connector.jsonl

# Machine-readable verdict for a ticket or CI
python3 the `scripts/oauth_triage.py` section below --token-file ./token.json --log ./connector.jsonl --json

# Redact a record before it goes into a ticket or a chat
python3 the `scripts/oauth_triage.py` section below --token-file ./token.json --redact

# Assert the reader's expectations explicitly
python3 the `scripts/oauth_triage.py` section below --token-file ./token.json --expect-flat --expect-absolute-expiry
```

| Exit | Meaning |
|---|---|
| 0 | No defect signals found in the supplied artifacts |
| 1 | Suspect findings only, worth a second probe |
| 2 | A defect class is confirmed by the artifacts |

Exit 0 is not a health check. If the symptom is live and the classifier is clean, the artifacts are
wrong, and Step 1 of the workflow is where to go back to.

## Workflow

### Step 1: Collect three artifacts

| Artifact | What it is | Why |
|---|---|---|
| Token record | the stored JSON the connector reads back, exactly as written | reveals envelope, field types, sentinels |
| Connector log | ordered events with timestamps: exchange, store, load, call, error | reveals order, races, which side failed |
| Timing | how long after a successful call the failure appears | separates expiry semantics from binding faults |

Redact secrets. The classifier needs key names, value types, and timestamps, never the token value.

### Step 2: Run the classifier

```bash
python3 the `scripts/oauth_triage.py` section below --token-file ./token.json --log ./connector.jsonl --json
```

### Step 3: Match the class to its fix

Each class has one cheap confirmation and one fix. Apply the confirmation before the fix, because the
fixes are destructive to each other: rotating credentials while the real fault is a shape mismatch
produces a second, harder incident.

#### Class A: Envelope mismatch

The exchange returns a nested payload and the reader expects flat keys, or the reverse. The token
exists, the reader cannot see it, and every health check that reads the file directly reports success.

Fix: normalise on write and keep one reader. Do not add fallbacks that probe two shapes, because they
turn a loud failure into a silent one that survives the next refactor.

#### Class B: Expiry semantics

A TTL is stored in a form the reader misinterprets: fractional `expires_in`, an `expires_at` of `0`
read as "no expiry" when it means "expired at the epoch", or a relative duration read as an absolute
timestamp.

Fix: store one absolute expiry as an integer, compute it once from the provider response, and treat
zero and missing as expired. Never treat a falsy expiry as permanent.

#### Class C: Rotation clobber

Two refresh paths run concurrently. The provider rotates the refresh token and invalidates the old one.
The losing path writes its dead token over the winner's, and the next refresh fails permanently.

Fix: one refresher per credential, guarded by a lock, with the store write inside the same critical
section as the exchange. Every other caller waits on that result instead of exchanging again.

#### Class D: Binding fault

The token is valid, unexpired, correctly stored, and one surface still rejects it: audience or resource
mismatch, issuer mismatch between environments, wrong tenant, or a multi-account install keyed by a
human-readable identifier two accounts share.

Fix: request the audience the surface actually advertises, and key stored credentials on a stable
account identifier rather than an email address or display name.

#### Class E: Poisoned negative cache

A failed handshake writes a machine-wide or organization-wide "needs authentication" marker. The marker
outlives the failure, so a later successful login does not clear it and the connector stays disabled
while every credential is valid.

Fix: scope the marker to the credential it describes, and clear it on a successful exchange. A negative
cache must never outlive the condition that produced it.

### Step 4: Verify with one full round trip

A fix is not verified by a successful login. It is verified by surviving a refresh. Report three facts:
the call succeeded before refresh, it succeeded after refresh, and it succeeded after a second refresh.
Two of three is not a fix.

## Examples

**Example: rotation clobber, the cheapest possible detection.** A connector works, then fails once a
day at roughly the same hour, and re-authenticating fixes it until the next day.

```bash
$ python3 the `scripts/oauth_triage.py` section below --token-file ./token.json --log ./connector.jsonl
primary_class: rotation_clobber
confidence:    high
  - [high] rotation_clobber: 2 exchange(s) within 60s of the previous one; concurrent refreshers rotate each other's token
  - [high] rotation_clobber: stored refresh_token does not match the most recent exchange result (19 vs 18 chars)
  - [medium] rotation_clobber: 1 store event(s) carry no refresh_token payload, so a clobbering writer cannot be distinguished from a correct one
next_probe:    Count concurrent refreshers; add a single-flight lock around exchange plus store, then re-check the stored refresh token.
exit_code:     2
```

The record was not corrupt and the credentials were not stale. Two components noticed the same expiry
at the same moment, one of them lost the rotation race, and its write decided which token survived.

**Example: envelope mismatch that survived a dependency upgrade.** A connector worked for months and
broke on a library upgrade that changed the serialiser. The stored file still held a valid token; the
only change was a wrapper key.

```bash
$ python3 the `scripts/oauth_triage.py` section below --token-file ./token.json --expect-flat
primary_class: envelope_mismatch
confidence:    high
  - [high] envelope_mismatch: token sits under nested key 'tokens'; a flat reader sees no access_token
exit_code:     2
```

**Example: a clean record.** Exit 0 means the artifacts support no defect. It does not mean the
connector is healthy, and the correct next move is to collect a log or a failing call, not to close the
ticket.

## Architecture

The classifier is deliberately three stages, and each stage is testable in isolation.

```
record + log  ->  detectors (5)  ->  findings (class, severity, evidence)
                                           |
                                           v
                                  verdict (primary class, confidence)
                                           |
                                           v
                                  next_probe (one action) + exit code
```

- **Detectors are independent.** Each one reads the artifacts and emits findings. No detector can
  suppress another, so a clean result from one never hides a fault in another.
- **Severity drives the verdict.** The primary class is the highest-severity class present. Confidence
  rises only when the top class reaches high severity; everything else is reported as medium so a weak
  signal cannot be presented as a conclusion.
- **Evidence is text.** Every finding carries a sentence a reviewer can check against the artifact
  without re-running the tool. A finding you cannot restate in words is not evidence.
- **No network calls.** The tool never contacts a provider, so it is safe to run inside an incident, on
  a laptop, or against artifacts exported from production.

## Installation

```bash
# As part of the engineering plugin bundle
claude /plugin install engineering-advanced-skills

# Or copy into any agent's skills tree
cp -r engineering/skills/mcp-oauth-triage ~/.claude/skills/
```

Python 3.8 or newer, standard library only, no credentials required.

## Output Format

The classifier emits either a line-oriented report or JSON.

```json
{
  "primary_class": "rotation_clobber",
  "confidence": "high",
  "findings": [
    {"class": "rotation_clobber", "severity": "high", "evidence": "3 exchanges within 60s; stored refresh token is older than last exchange"}
  ],
  "next_probe": "Count concurrent refresh callers; add a single-flight lock around the exchange and store.",
  "exit_code": 2
}
```

When reporting to a team, lead with the class and the single next probe. Mechanism, history, and the
classes you ruled out belong in an appendix most readers will never open.

## Troubleshooting

| Symptom | First thing to check | Likely class |
|---|---|---|
| Login succeeds, first call 401 | reader key list vs record keys | A or B |
| Fails at a fixed interval after a refresh | failure gap vs token lifetime | B |
| Fails once a day, re-auth fixes it | exchange count per window | C |
| One surface fails, another accepts the token | `aud` and `iss` vs surface metadata | D |
| Login appears to work, behaviour never changes | auth marker outside the credential | E |
| Data from another account | credential key: email vs stable id | D |
| 429s on the token endpoint | concurrent refreshers | C caused by retry loop |

## Anti-Patterns

| Anti-pattern | Why it hurts |
|---|---|
| Rotating the client secret first | destroys the evidence for class C and D and forces re-registration during an incident |
| Re-authenticating and closing the ticket | cures class E temporarily and hides A, B, and C completely |
| Adding a fallback that accepts two record shapes | converts a loud failure into a silent one that outlives the fix |
| Treating a falsy expiry as "never expires" | produces tokens that never refresh and fail on the provider side |
| Retrying the refresh in a loop on failure | turns a rotation fault into a provider-side rate limit and a locked credential |
| Probing a second surface to "see if it works there" | class D needs a claim comparison, not more failing calls |
| Declaring success after a successful login | the failure mode is refresh, so a login proves nothing |
| Storing credentials keyed by email address | two accounts, one key, wrong tenant's data |

## Verification Checklist

Before calling a connector fixed, all of the following must be true:

- The classifier exits 0 against the post-fix record.
- The record holds one absolute integer expiry, or the reader explicitly accepts relative TTLs.
- Exactly one refresher exists per credential, and a concurrency probe shows no parallel exchange.
- The stored refresh token matches the one returned by the most recent successful exchange.
- A call through the previously failing surface succeeds before a refresh and again after it.
- The negative cache, if one exists, is scoped to the credential and cleared on success.

## Maintaining This Skill

The detector matrix is a shipped artifact, not a suggestion:

```bash
python3 the `scripts/run_fixtures.py` section below --verbose   # expect 6/6
```

A new detector without a fixture in the `assets/fixtures/` section below and an expected verdict in
the `expected_outputs/verdicts.json` section below is untested code. Add all three in one commit.

## Related Skills

- **mcp-server-builder** for first-time server design: tool contracts, transport choice, and the
  initial OAuth wiring this skill assumes already worked once.
- **chaos-engineering** for rehearsing refresh failure deliberately, so the single-flight guard is
  tested before a provider outage tests it for you.
- **coding-agent-rollout** for the governance question of which credentials an agent may hold at all.

## References

- the `references/failure-classes.md` section below for the full decision table,
  per-class log signatures, and worked examples.
- the `references/verification-recipes.md` section below for the round-trip
  verification commands and the minimum evidence pack for a fix report.
- [assets/fixtures/](assets/fixtures/) for the fixture matrix used by the `scripts/run_fixtures.py` section below.

## references/failure-classes.md (inlined)

# Failure Classes: Decision Table and Log Signatures

Companion to `SKILL.md`. Use this file when the classifier returns a class you need to argue for, or
when it returns `none` against a live symptom and you have to decide which artifact is missing.

## The single question that separates the five classes

Ask: **did the token exchange succeed?**

| Answer | Then ask | Class |
|---|---|---|
| Exchange failed | Was the failure transient (5xx, timeout) or permanent (400, invalid_grant)? | Transient is not a class, retry with backoff. Permanent is class D or a registration fault |
| Exchange succeeded | Does the stored record carry the token the exchange returned? | No: class A. Yes: next row |
| Stored correctly | Does the epoch the record claims match the provider's view? | No: class B. Yes: next row |
| Expiry agrees | Did a second refresher write between the exchange and the store? | Yes: class C. No: next row |
| No clobber | Does the failing surface accept this token from another client? | Yes: class D. No: next row |
| Surface rejects it there too | Does an auth marker survive a successful login? | Yes: class E |

Transient failures are deliberately not a class. They matter only because a retry loop around a
transient failure creates class C, which is permanent. That is the most common way a provider blip
becomes a multi-day outage.

## Class A: Envelope mismatch

**Log signature**

```
exchange  200  {"tokens": {"access_token": "..."}}
store     200  wrote keys: ["tokens"]
load      200  keys present: false
call      401  missing access_token
```

The store and the reader disagree about depth. The token exists, the reader cannot see it, and every
health check that reads the file directly reports success.

**Second variant:** the writer stores flat keys and a newer reader was written against a nested schema.
Same symptom, opposite direction, and the fix belongs in the reader, not the writer.

**Third variant worth knowing:** the writer serialises a dataclass whose fields are snake_case while
the reader deserialises a model with camelCase aliases and no fallback. The record looks correct to a
human and empty to the parser.

**Worked example.** A connector worked for three months and broke on a dependency upgrade that changed
the serialiser. The stored file still contained a valid token. The only change was a wrapper key. The
correct response was to normalise the write path and delete the old reader in the same commit, not to
teach the reader both shapes.

## Class B: Expiry semantics

**Log signature**

```
exchange  200  expires_in: 3599.999
store     200  expires_at: 1793113293.123
load      200  expires_at: 1793113293   (truncated)
call      401  at t+3599.5
```

Or, for the sentinel variant:

```
store     200  expires_at: 0
load      200  treating expires_at 0 as no expiry
call      401  immediately after the next provider-side rotation
```

The dangerous variant is the falsy sentinel, because `if not expires_at: skip refresh` reads as
defensive code and is wrong. Zero means "expired at the epoch", never "unknown" and never "forever".

**Clock variant.** Two hosts, one skewed forward by minutes, sharing a credential store. The skewed host
writes an expiry in its own future, the honest host reads it as already past and refreshes constantly,
which then triggers class C.

**Confirmation arithmetic.** First failure timestamp minus issuance timestamp, compared with the token
lifetime the provider advertises. If those agree to within clock skew, the class is B. If the failure
arrives much earlier, keep looking.

## Class C: Rotation clobber

**Log signature**

```
exchange  200  refresh_token -> A
exchange  200  refresh_token -> B      (same credential, 40ms later)
store     200  refresh_token: A        (losing writer)
refresh   400  invalid_grant
refresh   400  invalid_grant
```

Providers that rotate refresh tokens invalidate the previous value on every exchange. Two callers, one
store, and the loser's write decides which token survives. The result is a credential that is dead on
both sides while each component believes it did the right thing.

**Where it comes from.** Startup warm-up plus the first real request; wake-from-sleep plus a scheduled
refresh; a retry decorator around the exchange without idempotence; a tool-call fan-out where several
handlers notice the same expiry at once.

**The mitigation that works.** One refresher per credential, a lock held across both the exchange and
the store write, and every other caller waiting on that result. A refresh that completes without
writing, or a write that happens outside the lock, reintroduces the class.

**The mitigation that does not work.** Comparing token strings before writing. It closes the window only
if the compare and the write are atomic, which they usually are not.

## Class D: Binding fault

**Log signature**

```
exchange  200  aud: https://api.other.example.com
call      401  {"error": "invalid_token", "error_description": "audience mismatch"}
```

Binding faults fail one surface while another accepts the same token. That is the discriminator: a
storage or expiry fault is indifferent to which endpoint you call.

**Sub-classes**

| Sub-class | Discriminator | Fix |
|---|---|---|
| Audience mismatch | token `aud` does not cover the failing surface's protected-resource metadata | request the advertised resource |
| Issuer mismatch | token `iss` names a different environment or tenant | point the client at the issuer that matches the surface |
| Scope under-grant | 403 with `insufficient_scope` while other calls succeed | request the scope the failing tool needs, at consent time |
| Account collision | data belongs to another account, no error at all | key credentials on a stable account id, never on email or display name |

Account collision is the one that produces no error and therefore no incident. It only surfaces when
someone notices a record that should not be there.

## Class E: Poisoned negative cache

**Log signature**

```
helper    502  preflight failed
store     200  needs_auth: true
login     200  user completed consent
call      401  connector disabled: needs auth
call      401  connector disabled: needs auth
```

A negative result was cached at a scope broader than the thing that failed. Fixing the cause does not
clear the effect, so re-authenticating appears to work and changes nothing visible.

**Where the marker usually lives.** A user-level settings file, a workspace-level cache, an
organization policy record, a keychain item separate from the credential, or a row in a database that
outlives the process.

**Confirmation that costs nothing.** Clear only the marker, leave credentials untouched, retry. Recovery
proves the class without a single new login. If clearing the marker restores service and the next
transient failure re-poisons it, the class is confirmed twice over.

## Reporting a verdict

Lead with three lines and stop:

1. Class, with confidence.
2. The one artifact or probe that confirmed it.
3. The single next action.

Mechanism, history, and the alternative classes you ruled out belong in an appendix that most readers
will never open. A report that opens with a narrative of the investigation invites a second round of
questions; a report that opens with a class invites a fix.

## references/verification-recipes.md (inlined)

# Verification Recipes

A login proves consent. It does not prove the connector survives a refresh, and refresh is where four of
the five classes live. Use these recipes to produce evidence a reviewer can check without trusting you.

## Recipe 1: Record shape

```bash
python3 scripts/oauth_triage.py --token-file ./token.json --expect-flat --expect-absolute-expiry
```

Expect exit 0. A non-zero exit names the field causing it. Run this after any change to a serialiser, a
dataclass, or a model alias.

## Recipe 2: Single refresher

The goal is to prove exactly one exchange happens per credential per expiry window.

```bash
python3 scripts/oauth_triage.py --token-file ./token.json --log ./connector.jsonl --json \
  | python3 -c "import json,sys; d=json.load(sys.stdin); print(d['primary_class'], d['confidence'])"
```

Then, with the connector under normal load, count exchange events in one window:

```bash
python3 - <<'PY'
import json
from collections import Counter

events = [json.loads(l) for l in open('connector.jsonl') if l.strip()]
exchanges = [e for e in events if str(e.get('event', '')).lower() in
             {'exchange', 'refresh', 'token_exchange', 'token_refresh'}]
print('exchanges:', len(exchanges))
print('distinct credentials:', len({e.get('credential') or e.get('account_id') or '?' for e in exchanges}))
PY
```

One exchange per credential per window is correct. Two or more inside the same window is class C, even
if the connector currently works, because the next rotation will decide a winner you cannot control.

## Recipe 3: Round trip across a refresh

This is the only recipe that proves a fix. Record all three results.

```bash
# 1. Call through the surface that was failing, before any refresh
curl -s -o /dev/null -w '%{http_code}\n' -H "Authorization: Bearer $TOKEN" "$SURFACE"

# 2. Force one refresh, then call again
#    (force by expiring the record or by invoking the connector's refresh entry point)
curl -s -o /dev/null -w '%{http_code}\n' -H "Authorization: Bearer $TOKEN" "$SURFACE"

# 3. Wait for the next scheduled refresh, then call a third time
curl -s -o /dev/null -w '%{http_code}\n' -H "Authorization: Bearer $TOKEN" "$SURFACE"
```

Two of three is not a fix. A pattern of 200, 200, 401 means the fault is downstream of the first
refresh, which usually points at class B or C rather than the original symptom.

## Recipe 4: Binding comparison

```bash
# What the token claims
python3 scripts/oauth_triage.py --token-file ./token.json --expect-aud "$SURFACE" --json

# What the surface advertises
curl -s "$SURFACE/.well-known/oauth-protected-resource" | python3 -m json.tool
```

Compare `aud` against the advertised `resource`, and `iss` against the advertised authorization server.
A mismatch on either is class D and no amount of re-authentication will change it.

## Recipe 5: Negative cache isolation

```bash
# 1. Snapshot the marker state
python3 scripts/oauth_triage.py --token-file ./token.json --json | grep -i cache

# 2. Clear only the marker, leave the credential untouched, retry
# 3. If service returns, the class is E, and the marker needs a scope
```

Do not delete the credential to test this. Deleting the credential confirms nothing and costs a login.

## Minimum evidence pack for a fix report

| Item | Command |
|---|---|
| Pre-fix verdict | `oauth_triage.py --token-file old.json --log old.jsonl --json` |
| Post-fix verdict | `oauth_triage.py --token-file new.json --log new.jsonl --json` |
| Exchange count under load | Recipe 2 |
| Round trip | Recipe 3, all three codes |
| Diff of the change | `git diff` of the writer, the reader, and the lock |
| Scope of any cache or marker touched | the exact path or key, and why that scope |

Six rows, six commands. If a row is empty, the fix is not verified, whatever the connector appears to do
in the moment.

## assets/fixtures/binding_record.json (inlined)

```json
{
  "access_token": "redacted-access",
  "account_email": "shared@example.com",
  "aud": "https://api.other.example.com",
  "expires_at": 1793116893,
  "iss": "https://issuer.one",
  "refresh_token": "redacted-refresh"
}
```

## assets/fixtures/clean_events.jsonl (inlined)

```json
{"event": "exchange", "result": {"refresh_token": "redacted-refresh"}, "ts": 1793112993}
{"event": "store", "ts": 1793112994}
{"event": "call", "ok": true, "ts": 1793113233}
```

## assets/fixtures/clean_record.json (inlined)

```json
{
  "access_token": "redacted-access",
  "account_id": "acct-1",
  "aud": "https://api.example.com/mcp",
  "expires_at": 1793116893,
  "refresh_token": "redacted-refresh",
  "scope": "read",
  "sub": "acct-1",
  "token_type": "Bearer"
}
```

## assets/fixtures/envelope_record.json (inlined)

```json
{
  "tokens": {
    "access_token": "redacted-access",
    "expires_at": 1793116893,
    "refresh_token": "redacted-refresh",
    "scope": "read",
    "token_type": "Bearer"
  }
}
```

## assets/fixtures/expiry_record.json (inlined)

```json
{
  "access_token": "redacted-access",
  "expires_at": 0,
  "expires_in": 3599.999,
  "refresh_token": "redacted-refresh"
}
```

## assets/fixtures/negative_cache_events.jsonl (inlined)

```json
{"event": "needs_auth", "ts": 1793112793}
{"event": "authenticated", "ts": 1793112893}
{"event": "error", "status": 401, "ts": 1793112993}
```

## assets/fixtures/negative_cache_record.json (inlined)

```json
{
  "access_token": "redacted-access",
  "expires_at": 1793116893,
  "needs_auth": true,
  "refresh_token": "redacted-refresh"
}
```

## assets/fixtures/rotation_events.jsonl (inlined)

```json
{"event": "exchange", "result": {"refresh_token": "new-token-one"}, "ts": 1793113193}
{"event": "exchange", "result": {"refresh_token": "new-token-two"}, "ts": 1793113203}
{"event": "exchange", "result": {"refresh_token": "newest-token-value"}, "ts": 1793113213}
{"event": "store", "ts": 1793113223}
```

## assets/fixtures/rotation_record.json (inlined)

```json
{
  "access_token": "redacted-access",
  "expires_at": 1793116893,
  "refresh_token": "stale-refresh-token"
}
```

## scripts/oauth_triage.py (inlined — save as oauth_triage.py to run)

```python
#!/usr/bin/env python3
"""oauth_triage — classify why an MCP connector lost authentication.

Reads a stored token record and (optionally) a connector event log, then reports
which of five failure classes the artifacts support: envelope mismatch, expiry
semantics, rotation clobber, binding fault, or poisoned negative cache.

Standard library only. No network calls. No secrets are printed.

Exit codes:
    0  no defect signals found
    1  suspect findings only
    2  a defect class is confirmed
"""

import argparse
import json
import sys
from datetime import datetime, timezone

SEVERITY_RANK = {"none": 0, "low": 1, "medium": 2, "high": 3}

SECRET_KEYS = {
    "access_token", "refresh_token", "id_token", "client_secret", "token",
    "password", "secret", "authorization", "api_key", "cookie",
}

# Keys a flat OAuth token record is expected to expose at the top level.
EXPECTED_FLAT_KEYS = ("access_token", "token_type", "expires_in", "expires_at",
                      "refresh_token", "scope")

# Log event names commonly emitted by MCP connector implementations.
EXCHANGE_EVENTS = {"exchange", "token_exchange", "refresh", "token_refresh",
                   "oauth_exchange", "oauth_refresh"}
STORE_EVENTS = {"store", "save", "persist", "write", "token_store"}
LOAD_EVENTS = {"load", "read", "get", "token_load"}
CALL_EVENTS = {"call", "tool_call", "invoke", "request", "http_call"}
ERROR_EVENTS = {"error", "fail", "failure", "denied", "unauthorized", "401", "403"}
NEEDS_AUTH_KEYS = {"needs_auth", "needsAuth", "needs_auth_cache", "auth_required",
                   "requires_auth", "reauth_required"}


def redact(value, depth=0):
    """Return a copy of value with secret-looking leaves replaced."""
    if depth > 12:
        return "<max-depth>"
    if isinstance(value, dict):
        out = {}
        for key, item in value.items():
            if key.lower() in SECRET_KEYS:
                out[key] = "<redacted:{}>".format(type(item).__name__)
            else:
                out[key] = redact(item, depth + 1)
        return out
    if isinstance(value, list):
        return [redact(item, depth + 1) for item in value]
    return value


def load_json(path):
    with open(path, "r", encoding="utf-8") as handle:
        return json.load(handle)


def load_jsonl(path):
    events = []
    with open(path, "r", encoding="utf-8") as handle:
        for lineno, line in enumerate(handle, 1):
            line = line.strip()
            if not line:
                continue
            try:
                events.append(json.loads(line))
            except ValueError:
                events.append({"parse_error": True, "line": lineno, "raw_len": len(line)})
    return events


def parse_ts(value):
    """Best-effort timestamp parse returning POSIX seconds or None."""
    if isinstance(value, (int, float)):
        # Treat very large values as milliseconds.
        return float(value) / 1000.0 if value > 1e11 else float(value)
    if not isinstance(value, str):
        return None
    text = value.strip().replace("Z", "+00:00")
    try:
        parsed = datetime.fromisoformat(text)
    except ValueError:
        return None
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=timezone.utc)
    return parsed.timestamp()


def event_name(event):
    for key in ("event", "type", "action", "name", "kind"):
        value = event.get(key)
        if isinstance(value, str):
            return value.strip().lower()
    return ""


def find_token_envelope(record):
    """Return (envelope_key, inner_dict) when the token lives one level down."""
    if not isinstance(record, dict):
        return None, None
    if "access_token" in record:
        return None, None
    for key, value in record.items():
        if isinstance(value, dict) and "access_token" in value:
            return key, value
    return None, None


def check_envelope(record, expect_flat):
    findings = []
    key, inner = find_token_envelope(record)
    if key is not None:
        findings.append({
            "class": "envelope_mismatch",
            "severity": "high",
            "evidence": "token sits under nested key '{}'; a flat reader sees no access_token".format(key),
        })
    if isinstance(record, dict):
        present = set(record.keys())
        missing = [k for k in EXPECTED_FLAT_KEYS if k not in present]
        if key is not None and inner:
            inner_missing = [k for k in EXPECTED_FLAT_KEYS if k not in set(inner.keys())]
            missing = inner_missing
        if expect_flat and missing and "access_token" not in present and key is None:
            findings.append({
                "class": "envelope_mismatch",
                "severity": "high",
                "evidence": "record has no access_token and is missing: {}".format(", ".join(missing)),
            })
    return findings


def check_expiry(record, expect_absolute):
    findings = []
    target = record
    key, inner = find_token_envelope(record)
    if inner is not None:
        target = inner
    if not isinstance(target, dict):
        return findings

    expires_in = target.get("expires_in")
    expires_at = target.get("expires_at")

    if isinstance(expires_in, float) and not expires_in.is_integer():
        findings.append({
            "class": "expiry_semantics",
            "severity": "medium",
            "evidence": "expires_in is fractional ({!r}); integer-only readers truncate it".format(expires_in),
        })
    if isinstance(expires_in, str):
        findings.append({
            "class": "expiry_semantics",
            "severity": "medium",
            "evidence": "expires_in is a string ({!r}); arithmetic on it depends on coercion".format(expires_in),
        })
    if expires_at is not None and not isinstance(expires_at, (int, float)):
        findings.append({
            "class": "expiry_semantics",
            "severity": "medium",
            "evidence": "expires_at is not numeric ({})".format(type(expires_at).__name__),
        })
    if isinstance(expires_at, (int, float)) and expires_at == 0:
        findings.append({
            "class": "expiry_semantics",
            "severity": "high",
            "evidence": "expires_at is 0; falsy-expiry readers treat this as 'never expires'",
        })
    if expires_at is None and expires_in is not None and expect_absolute:
        findings.append({
            "class": "expiry_semantics",
            "severity": "low",
            "evidence": "record stores only a relative TTL; caller asked for an absolute expiry",
        })
    if isinstance(expires_at, (int, float)) and expires_at > 1e11:
        findings.append({
            "class": "expiry_semantics",
            "severity": "low",
            "evidence": "expires_at looks like milliseconds ({}); readers assuming seconds will see a far-future token".format(expires_at),
        })
    return findings


def check_rotation(record, events):
    findings = []
    timed = []
    for event in events:
        name = event_name(event)
        if name in EXCHANGE_EVENTS:
            stamp = None
            for key in ("ts", "time", "timestamp", "at", "date"):
                stamp = parse_ts(event.get(key))
                if stamp is not None:
                    break
            timed.append((stamp, event))

    timed.sort(key=lambda pair: (pair[0] is None, pair[0] or 0.0))

    rapid = 0
    for index in range(1, len(timed)):
        previous = timed[index - 1][0]
        current = timed[index][0]
        if previous is not None and current is not None and (current - previous) <= 60:
            rapid += 1
    if rapid:
        findings.append({
            "class": "rotation_clobber",
            "severity": "high",
            "evidence": "{} exchange(s) within 60s of the previous one; concurrent refreshers rotate each other's token".format(rapid),
        })

    last_returned = None
    for event in events:
        result = event.get("result") or event.get("response") or {}
        if isinstance(result, dict) and isinstance(result.get("refresh_token"), str):
            last_returned = result["refresh_token"]

    stored = None
    target = record
    key, inner = find_token_envelope(record)
    if inner is not None:
        target = inner
    if isinstance(target, dict) and isinstance(target.get("refresh_token"), str):
        stored = target["refresh_token"]

    if last_returned is not None and stored is not None:
        same = last_returned == stored
        if not same:
            findings.append({
                "class": "rotation_clobber",
                "severity": "high",
                "evidence": "stored refresh_token does not match the most recent exchange result ({} vs {} chars)".format(len(stored), len(last_returned)),
            })
        if same:
            findings.append({
                "class": "rotation_clobber",
                "severity": "none",
                "evidence": "stored refresh_token matches the most recent exchange result",
            })

    unpaired_stores = 0
    for event in events:
        name = event_name(event)
        if name in STORE_EVENTS and not isinstance(event.get("refresh_token"), str):
            unpaired_stores += 1
    if unpaired_stores and (rapid or (last_returned is not None and stored != last_returned)):
        findings.append({
            "class": "rotation_clobber",
            "severity": "medium",
            "evidence": "{} store event(s) carry no refresh_token payload, so a clobbering writer cannot be distinguished from a correct one".format(unpaired_stores),
        })
    return findings


def first_claim(record, names):
    target = record
    key, inner = find_token_envelope(record)
    if inner is not None:
        target = inner
    if not isinstance(target, dict):
        return None
    claims = target.get("claims")
    for container in (target, claims if isinstance(claims, dict) else {}):
        for name in names:
            value = container.get(name)
            if isinstance(value, str) and value:
                return value
    return None


def check_binding(record, expect_aud, expect_iss):
    findings = []
    if expect_aud:
        actual = first_claim(record, ("aud", "audience", "resource"))
        if actual is None:
            findings.append({
                "class": "binding_fault",
                "severity": "medium",
                "evidence": "record exposes no audience claim; cannot prove the token was minted for {}".format(expect_aud),
            })
        elif expect_aud not in actual:
            findings.append({
                "class": "binding_fault",
                "severity": "high",
                "evidence": "token audience {!r} does not cover the requested surface {!r}".format(actual, expect_aud),
            })
    if expect_iss:
        actual = first_claim(record, ("iss", "issuer"))
        if actual is not None and expect_iss not in actual:
            findings.append({
                "class": "binding_fault",
                "severity": "high",
                "evidence": "token issuer {!r} does not match expected issuer {!r}".format(actual, expect_iss),
            })

    target = record
    key, inner = find_token_envelope(record)
    if inner is not None:
        target = inner
    if isinstance(target, dict):
        identity_keys = ("email", "account_email", "user_email", "username", "login")
        used = [k for k in identity_keys if isinstance(target.get(k), str)]
        has_stable = isinstance(target.get("account_id"), str) or isinstance(target.get("sub"), str)
        if used and not has_stable:
            findings.append({
                "class": "binding_fault",
                "severity": "medium",
                "evidence": "credentials keyed on {} with no stable account identifier; multi-account installs collide".format("/".join(used)),
            })
    return findings


def collect_needs_auth_keys(value, prefix="", depth=0):
    found = []
    if depth > 8:
        return found
    if isinstance(value, dict):
        for key, item in value.items():
            path = "{}.{}".format(prefix, key) if prefix else key
            if key in NEEDS_AUTH_KEYS or key.lower() in {k.lower() for k in NEEDS_AUTH_KEYS}:
                found.append((path, item))
            found.extend(collect_needs_auth_keys(item, path, depth + 1))
    elif isinstance(value, list):
        for index, item in enumerate(value):
            found.extend(collect_needs_auth_keys(item, "{}[{}]".format(prefix, index), depth + 1))
    return found


def check_negative_cache(record, events):
    findings = []
    for path, value in collect_needs_auth_keys(record):
        if value:
            findings.append({
                "class": "negative_cache",
                "severity": "medium",
                "evidence": "record carries a live auth marker at '{}'; confirm it is scoped to this credential".format(path),
            })

    marker_seen = False
    success_after_marker = False
    cleared = False
    for event in events:
        name = event_name(event)
        if name in ("needs_auth", "auth_required", "reauth", "mark_needs_auth"):
            marker_seen = True
        if name in ("success", "ok", "connected", "authenticated"):
            if marker_seen:
                success_after_marker = True
        if name in ("clear_needs_auth", "unmark", "invalidate_cache"):
            cleared = True

    if marker_seen and success_after_marker and not cleared:
        findings.append({
            "class": "negative_cache",
            "severity": "high",
            "evidence": "a needs-auth marker was set and a later success followed it, but no clear event exists; the marker outlives the failure",
        })
    return findings


def build_verdict(findings):
    """Collapse raw findings into (primary_class, confidence, actionable_findings)."""
    real = [f for f in findings if SEVERITY_RANK.get(str(f.get("severity")), 0) >= 1]
    if not real:
        return "none", "none", []

    per_class = {}
    for finding in real:
        name = finding["class"]
        rank = SEVERITY_RANK.get(str(finding.get("severity")), 1)
        if name not in per_class or rank > per_class[name]:
            per_class[name] = rank

    primary = max(per_class.items(), key=lambda pair: pair[1])[0]
    confidence = "high" if per_class[primary] >= 3 else "medium"
    return primary, confidence, real


# Embedded rotation-clobber case for --sample: three concurrent exchanges, one
# store, and a stored refresh token that matches none of the issued ones.
SAMPLE_RECORD = {
    "access_token": "redacted-access",
    "expires_at": 4102444800,
    "refresh_token": "stale-refresh-token",
}
SAMPLE_EVENTS = [
    {"event": "exchange", "result": {"refresh_token": "new-token-one"}, "ts": 1793113193},
    {"event": "exchange", "result": {"refresh_token": "new-token-two"}, "ts": 1793113203},
    {"event": "exchange", "result": {"refresh_token": "newest-token-value"}, "ts": 1793113213},
    {"event": "store", "ts": 1793113223},
]


def main(argv=None):
    parser = argparse.ArgumentParser(
        description="Classify why an MCP connector lost OAuth authentication.",
        epilog=(
            "Artifacts only: no network calls, no secrets printed.\n\n"
            "Examples:\n"
            "  oauth_triage.py --token-file token.json --log connector.jsonl\n"
            "  oauth_triage.py --token-file token.json --expect-flat --expect-absolute-expiry\n"
            "  oauth_triage.py --token-file token.json --redact\n"
            "  oauth_triage.py --sample --json"
        ),
        formatter_class=argparse.RawDescriptionHelpFormatter,
    )
    parser.add_argument("--token-file", help="Path to the stored token record (JSON)")
    parser.add_argument("--log", help="Path to a connector event log (JSONL)")
    parser.add_argument("--redact", action="store_true",
                        help="Print the token record with secret values removed, then exit")
    parser.add_argument("--expect-absolute-expiry", action="store_true",
                        help="Flag records that store only a relative TTL")
    parser.add_argument("--expect-flat", action="store_true",
                        help="Require a flat top-level token record")
    parser.add_argument("--expect-aud", help="Audience or resource the failing surface advertises")
    parser.add_argument("--expect-iss", help="Issuer the failing surface advertises")
    parser.add_argument("--json", action="store_true", help="Emit a JSON verdict")
    parser.add_argument("--verbose", action="store_true", help="Print each finding as it is produced")
    parser.add_argument("--sample", action="store_true",
                        help="Classify an embedded rotation-clobber record and log; no files needed")
    args = parser.parse_args(argv)

    if args.sample:
        args.token_file, args.log = "<sample>", "<sample>"

    if not args.token_file and not args.log:
        parser.print_help()
        return 1

    record = {}
    events = []

    if args.sample:
        record, events = dict(SAMPLE_RECORD), list(SAMPLE_EVENTS)
    elif args.token_file:
        try:
            record = load_json(args.token_file)
        except (OSError, ValueError) as exc:
            print("cannot read token file: {}".format(exc), file=sys.stderr)
            return 2

    if args.redact:
        print(json.dumps(redact(record), indent=2, sort_keys=True))
        return 0

    if args.log and not args.sample:
        try:
            events = load_jsonl(args.log)
        except OSError as exc:
            print("cannot read log file: {}".format(exc), file=sys.stderr)
            return 2

    findings = []
    findings.extend(check_envelope(record, args.expect_flat))
    findings.extend(check_expiry(record, args.expect_absolute_expiry))
    findings.extend(check_rotation(record, events))
    findings.extend(check_binding(record, args.expect_aud, args.expect_iss))
    findings.extend(check_negative_cache(record, events))

    primary, confidence, real = build_verdict(findings)

    if primary == "none":
        exit_code = 0
    elif confidence == "high":
        exit_code = 2
    else:
        exit_code = 1

    if args.json:
        payload = {
            "primary_class": primary,
            "confidence": confidence,
            "findings": real,
            "next_probe": None if primary == "none" else next_probe_for(primary),
            "exit_code": exit_code,
            "artifacts": {
                "token_file": args.token_file,
                "log": args.log,
                "events": len(events),
            },
        }
        print(json.dumps(payload, indent=2))
    else:
        print("primary_class: {}".format(primary))
        print("confidence:    {}".format(confidence))
        for finding in real:
            print("  - [{}] {}: {}".format(finding.get("severity"), finding["class"], finding["evidence"]))
        if primary != "none":
            print("next_probe:    {}".format(next_probe_for(primary)))
        print("exit_code:     {}".format(exit_code))

    if args.verbose:
        for finding in findings:
            print("finding: {} ({})".format(finding["class"], finding.get("severity")), file=sys.stderr)

    return exit_code


def next_probe_for(primary):
    probes = {
        "envelope_mismatch": "Print the keys the reader requests next to the keys the record has; normalise on write and delete any second reader.",
        "expiry_semantics": "Compare elapsed time at first failure with the provider's token lifetime; store one absolute integer expiry and treat zero as expired.",
        "rotation_clobber": "Count concurrent refreshers; add a single-flight lock around exchange plus store, then re-check the stored refresh token.",
        "binding_fault": "Compare the token's aud/iss claims with the failing surface's protected-resource metadata; key credentials on a stable account id.",
        "negative_cache": "Clear only the needs-auth marker, retry with the same credentials, then scope the marker to the credential it describes.",
    }
    return probes.get(primary, "Collect a token record plus a connector event log.")


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/run_fixtures.py (inlined — save as run_fixtures.py to run)

```python
#!/usr/bin/env python3
"""run_fixtures — regression harness for oauth_triage.

Runs oauth_triage.py over the shipped fixture matrix and compares each verdict
against expected_outputs/verdicts.json. Deterministic, standard library only.

Exit codes:
    0  every fixture matched its expected class and exit code
    1  a fixture produced an unexpected class or exit code
    2  the fixture matrix or the expected-output file could not be read
"""

import argparse
import json
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
SKILL_ROOT = os.path.dirname(HERE)
TRIAGE = os.path.join(HERE, 'oauth_triage.py')
FIXTURES = os.path.join(SKILL_ROOT, 'assets', 'fixtures')
EXPECTED = os.path.join(SKILL_ROOT, 'expected_outputs', 'verdicts.json')


def load_expected(path):
    with open(path, 'r', encoding='utf-8') as handle:
        return json.load(handle)


def run_case(case):
    argv = [sys.executable, TRIAGE,
            '--token-file', os.path.join(FIXTURES, case['record']),
            '--json']
    if case.get('log'):
        argv.extend(['--log', os.path.join(FIXTURES, case['log'])])
    argv.extend(case.get('args') or [])
    proc = subprocess.run(argv, capture_output=True, text=True, timeout=60)
    verdict = {}
    if proc.stdout.strip():
        try:
            verdict = json.loads(proc.stdout)
        except ValueError:
            verdict = {'parse_error': proc.stdout[:200]}
    return proc.returncode, verdict


def main(argv=None):
    parser = argparse.ArgumentParser(
        description="Run the oauth_triage fixture matrix.",
        epilog=(
            "Examples:\n"
            "  run_fixtures.py --verbose\n"
            "  run_fixtures.py --case rotation --json\n"
            "  run_fixtures.py --list\n"
            "  run_fixtures.py --sample --json"
        ),
        formatter_class=argparse.RawDescriptionHelpFormatter,
    )
    parser.add_argument("--fixtures", default=EXPECTED,
                        help="Path to the expected-output JSON (default: expected_outputs/verdicts.json)")
    parser.add_argument("--case", help="Run a single case by name")
    parser.add_argument("--list", action="store_true", help="List case names and exit")
    parser.add_argument("--json", action="store_true", help="Emit a JSON report")
    parser.add_argument("--verbose", action="store_true", help="Print every case, including passes")
    parser.add_argument("--sample", action="store_true",
                        help="Run the fixture matrix shipped with the skill (ignores --fixtures)")
    args = parser.parse_args(argv)

    if args.sample:
        args.fixtures = EXPECTED

    try:
        expected = load_expected(args.fixtures)
    except (OSError, ValueError) as exc:
        print("cannot read expected outputs: {}".format(exc), file=sys.stderr)
        return 2

    cases = expected.get('cases') or []
    if not cases:
        print("expected-output file contains no cases", file=sys.stderr)
        return 2

    if args.list:
        for case in cases:
            print("{}  {}".format(case.get('name'), case.get('primary_class')))
        return 0

    if args.case:
        selected = [c for c in cases if c.get('name') == args.case]
        if not selected:
            print("no case named {!r}; try --list".format(args.case), file=sys.stderr)
            return 2
        cases = selected

    results = []
    failures = 0
    for case in cases:
        try:
            code, verdict = run_case(case)
        except (OSError, subprocess.SubprocessError) as exc:
            results.append({'name': case.get('name'), 'passed': False,
                            'message': 'runner error: {}'.format(exc)})
            failures += 1
            continue
        want_class = case.get('primary_class')
        want_code = case.get('exit_code')
        got_class = verdict.get('primary_class')
        passed = (got_class == want_class) and (code == want_code)
        results.append({
            'name': case.get('name'),
            'passed': passed,
            'expected_class': want_class,
            'got_class': got_class,
            'expected_exit': want_code,
            'got_exit': code,
            'evidence': [f.get('evidence') for f in (verdict.get('findings') or [])],
        })
        if not passed:
            failures += 1

    if args.json:
        print(json.dumps({
            'total': len(cases),
            'passed': len(cases) - failures,
            'failed': failures,
            'results': results,
        }, indent=2))
    else:
        for row in results:
            if row.get('passed') and not args.verbose:
                continue
            print("{} {:16s} expected={}/{} got={}/{}".format(
                'PASS' if row.get('passed') else 'FAIL',
                str(row.get('name')),
                row.get('expected_class'), row.get('expected_exit'),
                row.get('got_class'), row.get('got_exit')))
            if not row.get('passed'):
                for line in row.get('evidence') or []:
                    if line:
                        print("     evidence: {}".format(line))
        print("{}/{} fixtures matched".format(len(cases) - failures, len(cases)))

    return 0 if failures == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
```

## expected_outputs/verdicts.json (inlined)

```json
{
  "cases": [
    {
      "name": "clean",
      "record": "clean_record.json",
      "log": "clean_events.jsonl",
      "args": [],
      "primary_class": "none",
      "exit_code": 0
    },
    {
      "name": "envelope",
      "record": "envelope_record.json",
      "log": null,
      "args": [
        "--expect-flat"
      ],
      "primary_class": "envelope_mismatch",
      "exit_code": 2
    },
    {
      "name": "expiry",
      "record": "expiry_record.json",
      "log": null,
      "args": [
        "--expect-absolute-expiry"
      ],
      "primary_class": "expiry_semantics",
      "exit_code": 2
    },
    {
      "name": "rotation",
      "record": "rotation_record.json",
      "log": "rotation_events.jsonl",
      "args": [],
      "primary_class": "rotation_clobber",
      "exit_code": 2
    },
    {
      "name": "binding",
      "record": "binding_record.json",
      "log": null,
      "args": [
        "--expect-aud",
        "https://api.example.com/mcp",
        "--expect-iss",
        "https://issuer.two"
      ],
      "primary_class": "binding_fault",
      "exit_code": 2
    },
    {
      "name": "negative_cache",
      "record": "negative_cache_record.json",
      "log": "negative_cache_events.jsonl",
      "args": [],
      "primary_class": "negative_cache",
      "exit_code": 2
    }
  ]
}
```

## examples/rotation-clobber-walkthrough.md (inlined)

# Example: triaging a connector that fails once a day

A worked walkthrough of the most common real shape. Everything below is reproducible from the shipped
fixtures in `assets/fixtures/`.

## The report

A team reports: "Our MCP connector disconnects every morning. Restarting fixes it. Reconnecting the
account fixes it too. It comes back the next day."

Three descriptions of the same event, and all three point at different fixes. Restarting clears an
in-memory path. Reconnecting replaces credentials. Neither addresses the cause.

## Artifact 1: the record

```bash
python3 scripts/oauth_triage.py --token-file assets/fixtures/rotation_record.json --redact
```

```json
{
  "access_token": "<redacted:str>",
  "expires_at": 1793116893,
  "refresh_token": "<redacted:str>"
}
```

The shape is correct. One flat record, one absolute integer expiry, a refresh token present. Nothing
here explains a daily failure, which is the first useful fact: the fault is not in storage shape, so
classes A and B are unlikely.

## Artifact 2: the log

```bash
python3 scripts/oauth_triage.py --token-file assets/fixtures/rotation_record.json \
  --log assets/fixtures/rotation_events.jsonl
```

```
primary_class: rotation_clobber
confidence:    high
  - [high] rotation_clobber: 2 exchange(s) within 60s of the previous one; concurrent refreshers rotate each other's token
  - [high] rotation_clobber: stored refresh_token does not match the most recent exchange result (19 vs 18 chars)
  - [medium] rotation_clobber: 1 store event(s) carry no refresh_token payload, so a clobbering writer cannot be distinguished from a correct one
next_probe:    Count concurrent refreshers; add a single-flight lock around exchange plus store, then re-check the stored refresh token.
exit_code:     2
```

Two exchanges inside one minute for a single credential (three in total, so two consecutive pairs fall
inside the window), and the stored refresh token predates the last exchange. The third finding is the
tell that matters most in practice: the store write carried no refresh token, so the writer that lost
the race had no way to record that it lost. That is the signature: a component refreshed, another component refreshed concurrently,
the provider invalidated the first token on the second exchange, and a late writer put a dead token back
in the store.

The "daily" periodicity is not a schedule. It is the token lifetime: every refresh window, whichever
process wakes first wins the race, and the loser's write is the one that persists.

## Artifact 3: why restarting appeared to work

A restart drops the in-memory credential and forces one refresh path to start alone, so the first
exchange after a restart cannot race. The connector then works until the next window where two paths
overlap. That is why the fix looked real and lasted exactly one token lifetime.

## The fix

```python
# One refresher per credential. The store write lives inside the same lock.
def refresh(credential_id, store, exchange, lock_factory):
    with lock_factory(credential_id):
        current = store.read(credential_id)
        if not is_expired(current):
            return current
        fresh = exchange(current["refresh_token"])
        store.write(credential_id, fresh)     # inside the lock, not after it
        return fresh
```

Three properties matter, and dropping any one of them reintroduces the class:

1. The expiry check happens **inside** the lock, so a caller that arrives second sees the fresh token
   instead of exchanging again.
2. The store write happens **inside** the lock. A write after release is the clobber.
3. The lock is keyed on the credential, not the process, so two processes cannot each hold "the" lock.

## Verification

```bash
# Post-fix record and log should classify clean
python3 scripts/oauth_triage.py --token-file new_token.json --log new_connector.jsonl

# And the fixture matrix should still be green if you touched the detector
python3 scripts/run_fixtures.py --verbose
```

Then run the three-call round trip from `references/verification-recipes.md`: succeed before a refresh,
succeed after one refresh, succeed after a second. A connector that survives two refreshes has survived
the window that produced the original symptom.

## What the same report would have looked like as a different class

| If the log had shown | The class would be | The fix would be |
|---|---|---|
| one exchange, then a 401 on the first call | B, expiry semantics | store an absolute integer expiry |
| one exchange, then a 401 on a different surface only | D, binding fault | request the advertised audience |
| no exchanges at all, and a persistent auth marker | E, poisoned cache | clear and scope the marker |
| a stored record with a nested wrapper key | A, envelope mismatch | normalise on write, delete the second reader |

One symptom, five fixes. That is the reason the classifier runs before the change, not after.
