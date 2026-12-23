---
status: done
---

# `stopPropagation` in `tests/dom.ts`

MDMA's tests for its confirm dialog (modular-digital-music-array#271) and track menu (#272) need to show that the page behind never sees an Esc the overlay took. Asked by MDMA (question 749), quoted as data:

> `stopPropagation` in `tests/dom.ts`, so a test can show the page behind never sees an Esc the overlay took.

## Done when

- A `FakeEvent` has `stopPropagation()`, and `dispatch` stops after the node where it was called, through capture, target, bubble and the document.
- Whether utsikt itself stops an Esc it turned into `close` is decided, and tested.

Done. utsikt doesn't stop an Esc it turned into `close`: it hears the Esc last, at the document, so stopping it there would keep it from nothing of the page's. A page's own listener ignores Esc while its state has an overlay open; a field inside the overlay can turn Esc into its own action, which already keeps the close from coming.
