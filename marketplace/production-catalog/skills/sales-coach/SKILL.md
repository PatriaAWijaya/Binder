---
name: sales-coach
description: >-
  Sales Coach. Listens to your sales call and tells you exactly what to say next. Reads the call's
  live captions (Google Meet's own captions, read by Claude in Chrome, or any captions file), and
  the moment the other side raises an objection ("it's too expensive", "let me think about it", "I
  need to ask my partner") it shows you, and only you, the answer to say next from your real offer.
  Also flags buying signals. Use when the user says "coach me on this call", "objection", or "review
  my call".
argument-hint: "[listen | card <objection> | review]"
---

# sales-coach

The coach sits beside the user on a live call, reads the captions as they appear, and answers one
question the whole time: what do I say next? It never speaks on the call. It only shows the user a card.

`${CLAUDE_SKILL_DIR}` below is this skill's folder (where this SKILL.md lives). `coach.py` is inlined in this file (see "## coach.py (inlined — save as coach.py to run)" below): save that block as `coach.py` in this skill's folder first, then run the commands below against the saved file. Also save the `objections.json` block below as `objections.json` in the same folder — `coach.py` reads it from there. The script reads and writes the pipeline file through the `pipeline` skill installed next to this one (`../pipeline/deals.py`).

```bash
python3 the `coach.py` section below listen --captions closer/calls/live.txt --me You
python3 the `coach.py` section below listen --captions closer/calls/live.txt --me You --follow
python3 the `coach.py` section below card --objection price
python3 the `coach.py` section below review --captions closer/calls/live.txt --me You
```

The answers come from `objections.json` filled with the user's own offer from `closer/pipeline.json`
(`me.offer`, `me.price`, `me.plan_b`, `me.value_line`, `me.proof`). If a field is missing, the card shows
`[your value line]` instead of making one up.

## Before the call

1. Run `/researcher` on the prospect and read the brief together.
2. Check `me.plan_b` and `me.value_line` are set and TRUE. The price answer is only as good as they are.
3. Agree the opening line with the user: "Mind if I keep captions on so I can take good notes?"
   Everyone on the call hears that before anything is captured.

## During the call (Google Meet)

1. The user turns on captions in Meet (the CC button). The captions appear on the page with the speaker's name.
2. With Claude in Chrome, read the captions area every few seconds (`get_page_text` or `read_page` on the
   Meet tab) and append each NEW finished line to `closer/calls/live.txt` as `Name: text`. Never click
   anything in the meeting, never unmute, never type in the chat.
3. After each new line from the other side, run `coach.py listen --captions closer/calls/live.txt` on the
   new lines and show the card in big, plain text:

```
Objection: price  (Dana: "It looks great, but honestly, it's too expensive for us right now.")
Say this next: Totally fair. Most practices win the cost back with 2 new patients a month.
Want to start on the $399 monthly plan instead, with no setup fee?
```

4. Keep it to the card. No paragraphs mid-call. The user is talking.

Zoom, Teams or a phone call: any captions or live transcript the user can see works the same way. Or the
user runs `coach.py listen --follow` in a terminal while the lines are appended.

## The objections it knows

price, timing, needs to think, someone else decides, already has someone, does it work, send me info.
Each has the words it listens for, the answer, and why that answer works. Add the user's own: edit
`objections.json` with what their customers really say and what really works for them.

## After the call

`coach.py review`: how much of the call the user talked (aim for under half), how many questions they
asked, every objection and buying signal, and whether a next step was agreed. Then `/record-keeper call`
with the notes, and `/proposal-writer` or `/contract-writer` for the next step.

## Example from the reel

On the Thursday call at 2:14 PM, after "So that's the site, with online booking built in," Dana Ortiz said,
"It looks great, but honestly, it's too expensive for us right now." The card: Objection: price, "Totally
fair. Most practices win the cost back with 2 new patients a month. Want to start on the $399 monthly plan
instead, with no setup fee?" Then "How soon could we start?": Buying signal, agree the next step. The
transcript is `call.example.txt` (illustrative: Dana and Harbor Lane Dental are fictional).

## What it never does

- Never speaks, types or acts on the call. It only shows the user a card.
- Never keeps audio. The captions text stays in the user's project.
- Never suggests a lie, a fake deadline, a fake discount or pressure. If the true answer is "we're not the
  right fit", it says so.

## Consent and truth

- Calls: tell everyone on the call that captions or notes are on, before you start. Some places (for example
  California, Florida, Washington, and many countries) need every person's consent to record. The coach reads
  live captions as text, keeps no audio, and is shown only to the user. It never speaks on the call.
- Nothing is sent, booked or signed without the user's explicit yes for that exact message, invite or
  document.
- Never invent a number, a result, a client, a review or a deadline. Fill in only what is true and ask when
  something is missing.

## coach.py (inlined — save as coach.py to run)

The script the commands above call is inlined here verbatim — upstream `sales-coach/coach.py`, MIT, Jakeschincariol/closer-skill @ 0b0107690e202010710a59eb7d0b47d331255e59. Audited 28 Nov 2026 (see `audit-skrip-r5-r9.md` in the katalog-v8 log): standard library only; read-only — it reads the captions file, objections.json and the pipeline file (optional) and prints cards; it writes nothing; no network, no subprocess, no credentials. BINDER ships skills as text only, so there is no separate `coach.py` file: save the block below as `coach.py` in this skill's folder first, then run the commands above against the saved file.

```python
#!/usr/bin/env python3
"""Listens to your sales call and tells you what to say next. Standard library only.

It reads the call's live captions as text (Google Meet's own captions, which Claude in
Chrome reads off the page, or any captions or transcript file), one line per turn:

    You: So that's the site, with online booking built in.
    Dana: It looks great, but honestly, it's too expensive for us right now.

and for every line from the other side it shows you, and only you:
  - an objection (price, timing, think-it-over, someone else decides, already has someone,
    does it work, send me info) and the answer to say next, filled from your offer
  - a buying signal ("how soon could we start?") and that it is time to ask for the close
  - a question they asked, so you answer it before you move on

  listen   reads a captions file once, or keeps reading it with --follow during the call
  card     the answer for one objection, filled from your offer
  review   after the call: talk time, questions you asked, objections and the next step

    python3 coach.py listen --captions closer/calls/live.txt --me You --follow
    python3 coach.py card --objection price
    python3 coach.py review --captions closer/calls/2026-10-29-harbor-lane.txt --me You

Your offer comes from "me" in closer/pipeline.json: offer, price, plan_b, value_line, proof.
Every answer it suggests must be true for you: it fills in your words, it never invents a number.
It keeps no audio. It never speaks on the call: you decide what to say.
"""

import argparse
import importlib.util
import json
import os
import re
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
OBJECTIONS = os.path.join(HERE, "objections.json")

LINE_RE = re.compile(r"^\s*(?:\[?\d{1,2}:\d{2}(?::\d{2})?\]?\s*)?([^:]{1,40}):\s*(.+?)\s*$")
BUYING = re.compile(r"how soon|when (can|could) (we|you) start|what('s| is) (the )?next step|send (me )?(the|a) "
                    r"(contract|agreement|invoice)|how do (we|i) (get started|sign up|start)|sounds good|let'?s do it"
                    r"|i'?m in\b|where do i sign|can we start", re.I)
QUESTION = re.compile(r"\?\s*$|^(how|what|when|where|why|who|can|could|do|does|is|are|will|would)\b", re.I)


def _pipeline():
    path = os.path.join(HERE, "..", "pipeline", "deals.py")
    if not os.path.exists(path):
        return None
    spec = importlib.util.spec_from_file_location("closer_deals", path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


P = _pipeline()


def load_objections():
    with open(OBJECTIONS, encoding="utf-8") as fh:
        lib = json.load(fh)
    for o in lib.values():
        o["re"] = re.compile("|".join(r"\b%s\b" % h for h in o["hear"]), re.I)
    return lib


def offer_from(pipeline_file):
    if P is None or not os.path.exists(pipeline_file):
        return {}
    return P.load(pipeline_file).get("me", {})


def fill(text, offer):
    def rep(m):
        v = offer.get(m.group(1))
        return v if v else "[your %s]" % m.group(1).replace("_", " ")
    return re.sub(r"\{(\w+)\}", rep, text)


def detect(text, lib):
    """The objection key heard in one line, or None. The first match in the library order wins."""
    for key, o in lib.items():
        if o["re"].search(text):
            return key
    return None


def parse_line(line):
    m = LINE_RE.match(line)
    if not m:
        return None, line.strip()
    return m.group(1).strip(), m.group(2).strip()


def coach_line(who, text, me, lib, offer):
    """What to show you for one caption line. None when it is your own line or nothing to say."""
    if not text or (who and who.lower() in (me.lower(), "you")):
        return None
    key = detect(text, lib)
    if key:
        o = lib[key]
        return {"kind": "objection", "who": who, "heard": text, "key": key, "label": o["label"],
                "say": fill(o["say"], offer), "why": o["why"]}
    if BUYING.search(text):
        return {"kind": "buying", "who": who, "heard": text, "label": "Buying signal",
                "say": "Great. The next step is %s. Want me to send that over today?" % (
                    offer.get("next_step") or "a short agreement"),
                "why": "They are asking how to buy. Stop selling and agree the next step."}
    if QUESTION.search(text):
        return {"kind": "question", "who": who, "heard": text, "label": "They asked a question",
                "say": "Answer it directly before you move on.", "why": text}
    return None


def show(card):
    bar = "-" * 60
    return "%s\n%s  (%s: \"%s\")\nSay this next: %s\n  %s\n%s" % (
        bar, card["label"], card["who"] or "them", card["heard"][:90], card["say"], card["why"], bar)


def listen(lines, me, lib, offer):
    cards = []
    for line in lines:
        who, text = parse_line(line)
        card = coach_line(who, text, me, lib, offer)
        if card:
            cards.append(card)
    return cards


def follow(path, me, lib, offer, poll=1.0):
    print("Listening to %s. Ctrl-C to stop." % path)
    pos = 0
    try:
        while True:
            if os.path.exists(path):
                with open(path, encoding="utf-8") as fh:
                    fh.seek(pos)
                    chunk = fh.read()
                    pos = fh.tell()
                for card in listen(chunk.splitlines(), me, lib, offer):
                    print(show(card), flush=True)
            time.sleep(poll)
    except KeyboardInterrupt:
        print("\nStopped listening.")


def review(lines, me, lib):
    mine = theirs = 0
    my_questions, objections, signals = [], [], []
    for line in lines:
        who, text = parse_line(line)
        if not text:
            continue
        words = len(text.split())
        if who and who.lower() in (me.lower(), "you"):
            mine += words
            if text.rstrip().endswith("?"):
                my_questions.append(text)
        else:
            theirs += words
            k = detect(text, lib)
            if k:
                objections.append((k, text))
            elif BUYING.search(text):
                signals.append(text)
    total = mine + theirs or 1
    last_mine = [parse_line(l)[1] for l in lines if (parse_line(l)[0] or "").lower() in (me.lower(), "you")]
    next_step = bool(last_mine) and bool(re.search(r"\b(monday|tuesday|wednesday|thursday|friday|tomorrow|next week"
                                                     r"|send|invite|calendar|agreement|contract|proposal)\b",
                                                     " ".join(last_mine[-3:]), re.I))
    return {"talk_share": round(100.0 * mine / total), "questions_asked": len(my_questions),
            "objections": objections, "buying_signals": signals, "next_step_agreed": next_step}


def main(argv=None):
    p = argparse.ArgumentParser(description="Tells you what to say next on a sales call.")
    p.add_argument("--file", default=os.path.join("closer", "pipeline.json"), help="for your offer (me)")
    sub = p.add_subparsers(dest="cmd", required=True)
    s = sub.add_parser("listen")
    s.add_argument("--captions", required=True)
    s.add_argument("--me", default="You", help="your name as it shows in the captions")
    s.add_argument("--follow", action="store_true")
    s = sub.add_parser("card")
    s.add_argument("--objection", required=True)
    s = sub.add_parser("review")
    s.add_argument("--captions", required=True)
    s.add_argument("--me", default="You")
    a = p.parse_args(argv)
    lib = load_objections()
    offer = offer_from(a.file)
    if a.cmd == "card":
        if a.objection not in lib:
            print("No objection %s. Try: %s" % (a.objection, ", ".join(lib)), file=sys.stderr)
            return 1
        o = lib[a.objection]
        print("%s\nSay this next: %s\n  %s" % (o["label"], fill(o["say"], offer), o["why"]))
        return 0
    if a.cmd == "listen" and a.follow:
        follow(a.captions, a.me, lib, offer)
        return 0
    with open(a.captions, encoding="utf-8") as fh:
        lines = fh.read().splitlines()
    if a.cmd == "listen":
        cards = listen(lines, a.me, lib, offer)
        for c in cards:
            print(show(c))
        if not cards:
            print("Nothing to coach yet.")
    else:
        r = review(lines, a.me, lib)
        print("You talked %d%% of the time%s." % (r["talk_share"], " (aim for under 50%)" if r["talk_share"] > 50 else ""))
        print("You asked %d questions." % r["questions_asked"])
        for k, t in r["objections"]:
            print("Objection (%s): %s" % (k, t))
        for t in r["buying_signals"]:
            print("Buying signal: %s" % t)
        print("Next step agreed: %s" % ("yes" if r["next_step_agreed"] else "NO. Send a recap with one clear next step."))
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

## objections.json (inlined — save as objections.json to run)

The data file `coach.py` reads from its own folder, inlined here verbatim — upstream `sales-coach/objections.json`, MIT, Jakeschincariol/closer-skill @ 0b0107690e202010710a59eb7d0b47d331255e59. Plain template data (no code): save the block below as `objections.json` in this skill's folder, next to `coach.py`.

```json
{
  "price": {
    "label": "Objection: price",
    "hear": ["too expensive", "too much", "can't afford", "cannot afford", "out of (our|my) budget", "over (our|my) budget", "no budget", "cheaper", "pricey", "costs? (a lot|too much)", "that's a lot", "steep", "(lower|better) price", "discount"],
    "say": "Totally fair. {value_line} Want to start on the {plan_b}?",
    "why": "Agree first, then make the price small next to what it brings back, then give a smaller first step. Never drop the price without changing what they get."
  },
  "timing": {
    "label": "Objection: timing",
    "hear": ["not (the )?right (time|now)", "bad time", "busy season", "next (year|quarter|month)", "after the holidays", "come back (to me )?(later|in)", "maybe later", "not yet", "too busy"],
    "say": "Makes sense. What would need to be true for this to be the right time? If it helps, we can do the work now and go live when you're ready.",
    "why": "Find out if timing is the real reason. If it is, agree a date and let /win-back come back then."
  },
  "think": {
    "label": "Objection: needs to think",
    "hear": ["think about it", "think it over", "sleep on it", "mull it over", "let me think", "get back to you"],
    "say": "Of course. So I can help you think it through: is it the price, the timing, or whether it will actually work for you?",
    "why": "'Let me think' usually hides one real question. Ask which one, kindly, once."
  },
  "authority": {
    "label": "Objection: someone else decides",
    "hear": ["talk to my (partner|wife|husband|boss|team|business partner|accountant)", "run it by", "check with", "not my (call|decision)", "need approval", "the board"],
    "say": "Makes sense. What will they want to know? I can send you a one-page summary to share, or we can grab 15 minutes with them this week.",
    "why": "Help them sell it inside. Offer the summary (/proposal-writer) or a second call with the decider."
  },
  "incumbent": {
    "label": "Objection: already has someone",
    "hear": ["already have (a|an|someone|somebody)", "we use", "my (nephew|cousin|friend) (does|built|made)", "happy with (our|my)", "already working with", "in-house"],
    "say": "Good, that means you already know it matters. What's one thing you wish they did better?",
    "why": "Do not knock the other option. Find the gap they already feel."
  },
  "proof": {
    "label": "Objection: does it work?",
    "hear": ["does (it|this) (actually )?work", "how do i know", "guarantee", "results", "proof", "tried (this|that) before", "burned before", "didn't work"],
    "say": "Fair question. Here's what happened for a business like yours: {proof}. Want me to send it over?",
    "why": "Answer with a real result you can show. If you have none yet, say so and offer a short first step instead."
  },
  "send_info": {
    "label": "Brush-off: send me info",
    "hear": ["send (me )?(some )?(info|information|details|something)", "email me (the )?(details|info)", "put it in an email"],
    "say": "Happy to. So I send the right thing: what matters most to you, getting more customers or saving time?",
    "why": "Send it, but ask one question first so the email answers what they care about. Book the next step before you hang up."
  }
}
```
