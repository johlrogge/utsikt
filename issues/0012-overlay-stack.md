---
status: done
---

# An overlay stack for menus and dialogs: Esc, focus back, focus trap

MDMA's console is moving onto utsikt, and its next slice needs menus and dialogs that behave alike. Its first user is MDMA's "Update all" confirm dialog (Settings > Updates, modular-digital-music-array#261). Asked by MDMA (question 570), quoted as data:

> an **overlay stack** for menus and dialogs: open on top, Esc closes the top one, focus returns to the opener, focus trapped in a modal, click outside closes a menu. That's ADR-068 §2-3 (`focusAfter`, the overlay stack). Today our `confirmDlg`/menus do this by hand in core.js.

This decides one of VISION's open points: whether utsikt comes with a few small shared behaviours, such as menus and dialogs that handle focus and Esc, or only the means to write them. The operator decides that before the design.

## Done when

- The operator has decided the open point, and `VISION.md` says what was decided.
- An overlay opens on top of the page. Esc closes the top one only. The focus goes back to the element that opened it.
- In a modal, Tab and Shift+Tab stay inside it. A click outside a menu closes the menu.
- The overlays are state, like the rest of the page: the page's state says which are open, and closing one is an action.
- Tests in memory, with focus, Tab and Esc in `tests/dom.ts` as needed. MDMA's "Update all" confirm dialog uses it.

Size: unknown until the architect has a design. It is the largest addition so far.

Goes with v0.7.0.
