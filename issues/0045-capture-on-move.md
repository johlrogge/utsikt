---
status: doing
---

# Capture once a gesture starts, not on the press

Asked by MDMA (question 988), quoted as data:

> the row captures the pointer on pointerdown (capture: "pointer"), so a swipe can't start on a button inside the row, or the capture eats the button's click. [...] Is there, or could there be, a way to capture only once the gesture's axis locks (after a few px of horizontal travel), so a tap stays a click?

## Design

With `capture: "pointer"`, the first `pointerdown` or `pointermove` whose handler gives an action captures the pointer, before the action, as a `pointerdown` does today. A row whose `pointerdown` gives `null` and whose `pointermove` gives an action only past the slop then lets a tap on a button inside it stay a click, and captures once the swipe starts. A pointer already captured isn't captured again.

## Done when

- Tests: a tap on a button in such a row clicks and captures nothing; a move past the slop captures on the row; a captured pointer isn't captured twice.
- The swipe recipe in the README starts from anywhere in the row, buttons included.

About 3 lines in `src`.
