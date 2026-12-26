---
status: done
---

# Pass on only a change: the user's edits written back, and no measure after an empty draw

Root cause of #53 (no draw when update keeps the state), found with the operator (questions 1297 and 1304): each step passed things on when something happened, not when something changed. The app drew on any action. The draw compared every node with the DOM, because it didn't know which nodes the user changed. The measure (#52) ran after any draw. `memo`'s documented cost (a skipped row keeps what the user typed) and #53's are the same flaw.

## Plan (the operator: yes, build it as one slice with #53, question 1304)

- App: draw only when `update` gives a new state (#53).
- Renderer: it records a node whose value or checked state the user changed (`input`, `change`). In the frame after the event, it writes that node's last drawn view back, unless a newer draw has written it. So a skipped draw and a skipped `memo` row both keep the user's node in step with the state.
- Renderer: a draw asks for the viewport measure only when it wrote, created, moved or removed something. Scroll and resize measure as now.
- README: the `memo` caveat goes, and #53 adds none.
- About 20 lines on top of #53.

## Done when

- A field whose update refuses a keystroke (returns the same state) shows the state again in the next frame, also inside a skipped `memo` row, tested.
- A viewport action whose update keeps the state gives no draw, measure or layout after it, and a CSS-like shift each frame gives one action, not one per frame, tested.

## Cost

- src/reconcile.ts: +46 lines (56 added, 10 removed).
- An element whose event gave an action, whatever the event, gets the attributes it was last drawn with back through `writeAttr`, at the end of the next draw, so the restore is part of the draw, whatever the schedule. That covers a refused keystroke, `change` or `details` toggle, also in a `memo`-skipped row. A handler that gives `null` records and writes nothing, so a composition is left alone. A field drawn without `value` stays uncontrolled.
- The same views as the last completed draw, set only by the newest of nested draws, skip the reconcile, as `memo` does, and only write those elements back; `outside` inert is not tried again then.
- A draw measures the viewport only when it wrote, created, moved or removed a node, or scrolled a focused one into view. A page autoscroll measures in the frame it scrolled, once per frame.
- Not covered: `checked`, since utsikt has no checkbox yet.
