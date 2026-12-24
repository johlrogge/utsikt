---
status: doing
---

# Esc cancels a gesture

For drag to reorder (#39): Esc cancels the drag.

## Done when

- An overlay kind `"gesture"`, drawn while a gesture lasts, gives its `close` on Esc, moves no focus and doesn't close on a click outside.

About 8 lines. Open: this, or Esc on the focused handle (Safari doesn't focus a clicked button).
