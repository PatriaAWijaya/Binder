# BINDER and CRM Studio design contract

Owner order 18 Dec 2026. One contract, two identities. BINDER keeps its word
label sidebar and pastel blue accent. CRM Studio keeps its icon rail, black
icons and pastel red Save Leads. Neither identity replaces the other.

## Controls

- 44px: the main action, form controls, dialog actions, action bars.
- 36px: secondary buttons and dense toolbars.
- 32px minimum: a row icon, with a wider click area where the row allows it.
- No standalone click target below 32px.
- Busy: spinner plus a running verb, `aria-busy`, double click prevented.
- Disabled: plainly dimmer, never a colour that reads as active, with the
  reason visible beside it when the user can fix the reason.
- Focus: 2px ring with offset, visible in both themes.

## Type

- Page title 32/40 bold. Section title 20/28 semibold. Dialog title 16/24.
- Body and buttons 15/22. Labels, inputs and dense table cells 14/20.
- 13/18 only for meta such as time and counters. Nothing functional below 13.
- Numbers use tabular figures. No fluid type.

## State, every list and table

Loading with a running verb, empty with one real next action, error with a
plain cause and a way out, normal. A press always gives a visible plain
result. Only a user cancel may stay silent.

## Plain verdict first

Every complex surface answers in order: what is my state, how far or how
sure, why, what do I do next. The plain summary stays visible, the reason is
one tap away, technical detail folds below. Colour never carries meaning
alone, a word always stands beside it. Success is never claimed before it is
proved.

## Surfaces

- One main action per section. Labels above fields, never placeholder only.
- Tables: summary, then trend, then detail. Numbers right aligned, identity
  column stays visible, an all empty column narrows.
- Dialogs are opaque with a visible close, focus starts safe and returns to
  the trigger. Risky actions name count and impact in full words.
- Motion 120ms hover and press, 180ms dialog, no bounce. Reduced motion
  makes durations zero.
