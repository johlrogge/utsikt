---
status: done
---

# Esc cancels a gesture

For drag to reorder (#39): Esc cancels the drag.

## Done when

- An overlay kind `"gesture"`, drawn while a gesture lasts, gives its `close` on Esc, moves no focus and doesn't close on a click outside.

About 8 lines. Open: this, or Esc on the focused handle (Safari doesn't focus a clicked button).

Done: kind `"gesture"`, a row in the table of kinds in `src/overlay.ts`; it keeps its node, so an element becomes one without being recreated. Esc on the focused handle is left out.
