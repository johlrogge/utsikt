---
status: done
---

# No draw when update keeps the state

From MDMA (question 1293, finding 1, quoted): "`start` draws after every action even when `update` returns the same state. A CSS fade on a list's ancestor (translateY over 240 ms) moves the list a fraction of a pixel each frame, so `watch.viewport` reports, the update keeps its state, the draw still runs and asks for another measure frame: a draw plus a forced layout every frame until the fade ends. That made our first draw 250 ms instead of 35. We now skip in our own mount when the state is identical; could `start` skip the draw itself?"

## Plan (the operator: yes, build it, question 1294)

- In `start` (src/app.ts), an action whose `update` returns the same state object, by reference, schedules no draw. Its effects still run. `update` is pure, so the same state draws the same view.
- About 2 lines; a test in tests/app_test.ts; a sentence in the README where `update` is explained.

## Done when

- An action whose update returns the state it was given gives no draw, tested; an action that gives a new state still draws once per frame.

## Cost

- src/app.ts: +10 lines (11 added, 1 removed). After review, an action that keeps the state still schedules, and draws the screen it last drew, the same object, without `view`; the renderer then only writes the typed fields back (#56). A view that threw is tried again on the next action.
