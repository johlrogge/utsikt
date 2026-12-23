---
status: done
---

# Decide a click outside a menu in the capture phase

MDMA's track menu (modular-digital-music-array#272) sits over a track list whose drag handles stop propagation. Asked by MDMA (question 749), quoted as data:

> Decide "outside a menu" in the capture phase: today a page's stopPropagation (our track list's drag handles) keeps a menu open, since utsikt listens in the bubble phase.

## Done when

- A click outside the top menu gives its `close` even when the page stops the click's propagation, tested on the fake DOM.
- The click that opened a menu still doesn't close it, with a host that draws in a microtask.

Done: the click is judged when it begins, in the capture phase. When an element of the page with a click action is under it, the close comes right after that element's action, as a toggle needs; when there is none, it comes at once, so no stop can keep the menu open.

Left open: a listener that stops the click between the document and an element with a click action, or that calls `stopImmediatePropagation` in a capture listener on the document added before the menu opened, still keeps the close from coming.
