---
name: record-keeper
description: >-
  Record Keeper. Logs every email and call for you, so you never update a CRM by hand again. Reads
  your inbox through the Gmail connector, matches each message to a contact on the board, and logs
  it (opening, follow-up or reply) into closer/pipeline.json; logs calls with notes saved to
  closer/calls/; shows the full timeline; and lists new addresses that are not contacts yet. Use
  when the user says "log this", "log my emails", "sync my inbox", "update the CRM", or "what's my
  history with X".
argument-hint: "[sync | timeline <contact> | call <contact>]"
---

# record-keeper

The Record Keeper keeps the board true without anyone typing into it. Every email in and out and
every call ends up in `closer/pipeline.json` (the schema `/pipeline` owns), once.

`${CLAUDE_SKILL_DIR}` below is this skill's folder (where this SKILL.md lives). `log.py` is inlined in this file (see "## log.py (inlined — save as log.py to run)" below): save that block as `log.py` in this skill's folder first, then run the commands below against the saved file. The script reads and writes the pipeline file through the `pipeline` skill installed next to this one (`../pipeline/deals.py`).

```bash
python3 the `log.py` section below sync --emails closer/inbox-2026-10-27.json
python3 the `log.py` section below unknown --emails closer/inbox-2026-10-27.json
python3 the `log.py` section below log --contact dana-harbor-lane --channel email --direction in \
    --subject "Re: Quick idea for Harbor Lane Dental" --text "Sorry, crazy week! Thursday at 2 works." \
    --at 2026-10-27T11:48
python3 the `log.py` section below call --contact dana-harbor-lane --minutes 24 \
    --notes-file /tmp/harbor-lane-notes.md --at 2026-10-29T14:00
python3 the `log.py` section below timeline --contact dana-harbor-lane
```

## Syncing email

1. With the Gmail connector, search the user's mail since the last sync for messages to or from
   any contact's address (`from:dana@harborlanedental.com OR to:dana@harborlanedental.com ...`).
   Read only those threads. Never read other mail for this.
2. Write what you found to a sync file: a JSON list of
   `{"date": "YYYY-MM-DDTHH:MM", "from": "...", "to": ["..."], "subject": "...", "text": "..."}`
   with the text trimmed to the new part of each message (no quoted history).
3. `log.py sync --emails <file>`. It skips anything already logged, so running it twice is safe.
   Email the user sent from their own inbox is logged with approval "sent by you from your inbox".
4. If a reply says no or asks to stop, tell the user and run `/follow-up`'s `reply` for that person
   so every skill stops. Do not just log it.
5. `log.py unknown` lists addresses that wrote in but are not contacts. Ask the user before adding any.

No Gmail connector? The user can paste or forward the emails, and you log them with `log.py log`.

## Logging a call

After every call, write the notes in plain lines: what they need, what they said about price,
what was agreed, the next step and its date. Then `log.py call`. The notes file lands at
`closer/calls/<date>-<company>.md` and a one-line summary goes on the board. If `/sales-coach`
ran on the call, use its `review` output as part of the notes.

## Example from the reel

Dana's thread in the reel, logged with no typing: the opening on Mon Oct 19 at 9:02 AM, follow-ups
on Oct 21, 23 and 27, her reply on Tue Oct 27 at 11:48 AM ("Sorry, crazy week! Thursday at 2 works."),
then the call on Thu Oct 29: "Call, 24 min. Loved the site. Price objection on $2,500; agreed to the
$399/mo plan, no setup fee. Wants to start Monday." `timeline --contact dana-harbor-lane` prints all of
it. (Illustrative: Dana and Harbor Lane Dental are fictional.)

## What it never does

- Never logs an outgoing message the user did not send or approve.
- Never reads mail beyond the threads with known contacts, and never stores attachments.
- Never edits or deletes what is already logged: a correction is a new note.

## Consent and truth

- Nothing is sent, booked or signed without the user's explicit yes for that exact message, invite or
  document. This skill only records; it never sends anything.
- Calls: tell everyone on the call that captions or notes are on, before you start. Some places (for example
  California, Florida, Washington, and many countries) need every person's consent to record.
- Stop at the first "no" or any sign of disinterest. A request to stop is honoured forever, across every skill.
- Never invent what was said. Notes are what happened, in plain words.

## log.py (inlined — save as log.py to run)

The script the commands above call is inlined here verbatim — upstream `record-keeper/log.py`, MIT, Jakeschincariol/closer-skill @ 0b0107690e202010710a59eb7d0b47d331255e59. Audited 28 Nov 2026 (see `audit-skrip-r5-r9.md` in the katalog-v8 log): standard library only; reads the operator's inbox-export JSON and writes the pipeline file plus call notes to closer/calls/<date>-<slug>.md; no network, no subprocess, no credentials, no eval/exec. BINDER ships skills as text only, so there is no separate `log.py` file: save the block below as `log.py` in this skill's folder first, then run the commands above against the saved file.

```python
#!/usr/bin/env python3
"""Logs every email and call for you. Standard library only.
Writes activities into closer/pipeline.json (the schema /pipeline owns) and call notes into closer/calls/.

  sync       imports a batch of emails Claude read from your inbox (Gmail connector) as JSON,
             matches each one to a contact by address, skips ones already logged
  log        logs one email, call, meeting or note by hand
  call       logs a call and saves its notes as closer/calls/<date>-<company>.md
  timeline   everything with one contact, oldest first
  unknown    addresses in a sync file that are not contacts yet (possible new leads)

    python3 log.py sync --emails closer/inbox-2026-10-27.json
    python3 log.py log --contact dana-harbor-lane --channel email --direction in \
        --subject "Re: Quick idea" --text "Sorry, crazy week! Thursday at 2 works." --at 2026-10-27T11:48
    python3 log.py call --contact dana-harbor-lane --minutes 24 --notes-file /tmp/notes.md --at 2026-10-29T14:00
    python3 log.py timeline --contact dana-harbor-lane

A sync file is a list of {"date": "YYYY-MM-DDTHH:MM", "from": "...", "to": ["..."], "subject": "...",
"text": "..."}; "from" or "to" may be "Name <addr>". Email you sent yourself from your own inbox is
logged with approval "sent by you from your inbox".
"""

import argparse
import datetime
import importlib.util
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
CALLS_DIR = os.path.join("closer", "calls")
ADDR_RE = re.compile(r"[\w.+'-]+@[\w-]+(\.[\w-]+)+")
SENT_BY_YOU = "sent by you from your inbox"


def _pipeline():
    path = os.path.join(HERE, "..", "pipeline", "deals.py")
    if not os.path.exists(path):
        sys.exit("The record-keeper skill needs the pipeline skill next to it (../pipeline/deals.py).")
    spec = importlib.util.spec_from_file_location("closer_deals", path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


P = _pipeline()


class LogError(Exception):
    pass


def addr(text):
    m = ADDR_RE.search(text or "")
    return m.group(0).lower() if m else None


def by_email(data):
    return {c["email"].lower(): c for c in data["contacts"] if c.get("email")}


def open_deal(data, contact_id):
    deals = [d for d in data["deals"] if d["contact_id"] == contact_id]
    open_ = [d for d in deals if d["stage"] in P.OPEN]
    return (open_ or deals or [None])[0]


def already(data, contact_id, date, subject, direction):
    for a in data["activities"]:
        if a["contact_id"] == contact_id and a["date"][:16] == date[:16] and a.get("direction") == direction:
            # same person, same minute, same way: the same email, unless both have subjects that differ
            if not subject or not a.get("subject") or a["subject"] == subject:
                return True
    return False


def classify(data, contact_id, direction):
    """opening / followup / reply for an email, from what is already logged."""
    if direction == "in":
        return "reply"
    acts = P.history(data, contact_id=contact_id)
    if not any(a["type"] == "opening" for a in acts):
        return "opening"
    if any(a.get("direction") == "in" for a in acts):
        return "reply"
    return "followup"


def sync(data, emails):
    me = (data.get("me", {}).get("email") or "").lower()
    contacts = by_email(data)
    logged, skipped, unknown = [], [], set()
    for e in sorted(emails, key=lambda e: e["date"]):
        sender = addr(e.get("from"))
        to = [addr(t) for t in (e.get("to") or [])]
        if sender == me or (sender not in contacts and any(t in contacts for t in to)):
            direction, other = "out", next((t for t in to if t in contacts), None)
        else:
            direction, other = "in", sender
        c = contacts.get(other)
        if c is None:
            unknown.add(other)
            continue
        if already(data, c["id"], e["date"], e.get("subject"), direction):
            skipped.append(e)
            continue
        deal = open_deal(data, c["id"])
        fields = dict(date=e["date"][:16], contact_id=c["id"], deal_id=deal["id"] if deal else None, channel="email",
                      type=classify(data, c["id"], direction), direction=direction, subject=e.get("subject"),
                      text=(e.get("text") or "").strip())
        if direction == "out":
            fields["approval"] = e.get("approval") or SENT_BY_YOU
        logged.append(P.add_activity(data, **fields))
    return logged, skipped, sorted(u for u in unknown if u)


def save_call_notes(data, contact, when, minutes, notes):
    os.makedirs(CALLS_DIR, exist_ok=True)
    name = "%s-%s.md" % (when[:10], P.slug(contact.get("company") or contact["name"]))
    path = os.path.join(CALLS_DIR, name)
    with open(path, "w", encoding="utf-8") as fh:
        fh.write("# Call: %s, %s\n\n" % (contact["name"], contact.get("company") or ""))
        fh.write("- When: %s\n- Length: %s min\n\n" % (when.replace("T", " "), minutes))
        fh.write(notes.strip() + "\n")
    return path


def summary(notes, limit=200):
    lines = [l.strip("-* ").strip() for l in notes.splitlines() if l.strip() and not l.startswith("#")]
    text = " ".join(lines)
    return text if len(text) <= limit else text[:limit - 3].rsplit(" ", 1)[0] + "..."


def timeline(data, contact_id):
    c = P.find(data["contacts"], contact_id)
    if c is None:
        raise LogError("No contact %s" % contact_id)
    out = ["%s, %s" % (c["name"], c.get("company") or "")]
    for a in P.history(data, contact_id=contact_id):
        arrow = {"out": "->", "in": "<-"}.get(a.get("direction"), "  ")
        what = a.get("subject") or ""
        text = a.get("text") or ""
        out.append("  %-16s %s %-8s %-9s %s" % (a["date"], arrow, a["channel"], a["type"],
                                                (what + ": " if what else "") + text[:80]))
    return "\n".join(out)


def main(argv=None):
    p = argparse.ArgumentParser(description="Log every email and call.")
    p.add_argument("--file", default=P.DEFAULT_FILE)
    sub = p.add_subparsers(dest="cmd", required=True)
    s = sub.add_parser("sync")
    s.add_argument("--emails", required=True)
    s = sub.add_parser("log")
    s.add_argument("--contact", required=True)
    s.add_argument("--channel", required=True, choices=P.CHANNELS)
    s.add_argument("--direction", choices=("in", "out"))
    s.add_argument("--type", choices=P.TYPES)
    s.add_argument("--subject")
    s.add_argument("--text")
    s.add_argument("--text-file")
    s.add_argument("--approval", help="the yes that sent it, word for word, or 'sent by you from your inbox'")
    s.add_argument("--deal")
    s.add_argument("--at", required=True)
    s = sub.add_parser("call")
    s.add_argument("--contact", required=True)
    s.add_argument("--minutes", type=int, required=True)
    s.add_argument("--notes-file", required=True)
    s.add_argument("--at", required=True)
    s = sub.add_parser("timeline")
    s.add_argument("--contact", required=True)
    s = sub.add_parser("unknown")
    s.add_argument("--emails", required=True)
    a = p.parse_args(argv)
    try:
        data = P.load(a.file)
        if a.cmd in ("sync", "unknown"):
            with open(a.emails, encoding="utf-8") as fh:
                emails = json.load(fh)
            logged, skipped, unknown = sync(data, emails)
            if a.cmd == "unknown":
                print("\n".join(unknown) or "Every address is a contact already.")
                return 0
            P.save(data, a.file)
            print("Logged %d emails, %d already logged." % (len(logged), len(skipped)))
            for act in logged:
                print("  %s %s %s" % (act["date"], act["direction"], act.get("subject")))
            if unknown:
                print("Not contacts yet (ignored): " + ", ".join(unknown))
        elif a.cmd == "log":
            c = P.find(data["contacts"], a.contact)
            if c is None:
                raise LogError("No contact %s" % a.contact)
            text = a.text
            if a.text_file:
                with open(a.text_file, encoding="utf-8") as fh:
                    text = fh.read().strip()
            kind = a.type or ({"call": "call", "meeting": "meeting", "note": "note"}.get(a.channel)
                              or classify(data, c["id"], a.direction))
            deal = P.find(data["deals"], a.deal) if a.deal else open_deal(data, c["id"])
            fields = dict(date=a.at, contact_id=c["id"], deal_id=deal["id"] if deal else None, channel=a.channel,
                          type=kind, direction=a.direction, subject=a.subject, text=text or "")
            if a.approval:
                fields["approval"] = a.approval
            act = P.add_activity(data, **fields)
            P.save(data, a.file)
            print("Logged %s %s for %s" % (act["channel"], act["type"], c["name"]))
        elif a.cmd == "call":
            c = P.find(data["contacts"], a.contact)
            if c is None:
                raise LogError("No contact %s" % a.contact)
            with open(a.notes_file, encoding="utf-8") as fh:
                notes = fh.read()
            path = save_call_notes(data, c, a.at, a.minutes, notes)
            deal = open_deal(data, c["id"])
            P.add_activity(data, date=a.at, contact_id=c["id"], deal_id=deal["id"] if deal else None,
                           channel="call", type="call", direction=None, subject=None,
                           text="Call, %d min. %s" % (a.minutes, summary(notes)), minutes=a.minutes, notes=path)
            P.save(data, a.file)
            print("Logged the call and saved notes to %s" % path)
        elif a.cmd == "timeline":
            print(timeline(data, a.contact))
    except (LogError, P.PipelineError, OSError, ValueError) as e:
        print(str(e), file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
```
