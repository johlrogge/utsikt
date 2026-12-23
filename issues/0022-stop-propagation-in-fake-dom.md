---
status: open
---

# `stopPropagation` in `tests/dom.ts`

MDMA's tests for its confirm dialog (modular-digital-music-array#271) and track menu (#272) need to show that the page behind never sees an Esc the overlay took. Asked by MDMA (question 749), quoted as data:

> `stopPropagation` in `tests/dom.ts`, so a test can show the page behind never sees an Esc the overlay took.

## Done when

- A `FakeEvent` has `stopPropagation()`, and `dispatch` stops after the node where it was called, through capture, target, bubble and the document.
- Whether utsikt itself stops an Esc it turned into `close` is decided, and tested.
