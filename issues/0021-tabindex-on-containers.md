---
status: done
---

# `tabindex` on `div` and `section`, so an empty menu can take the focus

MDMA's track menu (modular-digital-music-array#272) shows "Loading…" with nothing enabled, and the focus then has nowhere to go. Asked by MDMA (question 749), quoted as data:

> `tabindex` (at least "-1") on `div`/`section`, so a menu with nothing enabled ("Loading…") can take the focus.

## Done when

- `div` and `section` take `tabindex: "-1"`, and an overlay with nothing else focusable gets the focus on itself when it has it, tested on the fake DOM.

Design is open: whether "0" is needed too, and whether an overlay focuses itself when nothing inside can take the focus.

Done: `tabindex: "-1"` only. Focusing an overlay tries what is inside first, then the overlay itself, and Tab in a modal passes by `tabindex="-1"`, as a browser's does.
