---
status: done
---

# Decide a click outside a menu in the capture phase

MDMA's track menu (modular-digital-music-array#272) sits over a track list whose drag handles stop propagation. Asked by MDMA (question 749), quoted as data:

> Decide "outside a menu" in the capture phase: today a page's stopPropagation (our track list's drag handles) keeps a menu open, since utsikt listens in the bubble phase.

## Done when

- A click outside the top menu gives its `close` even when the page stops the click's propagation, tested on the fake DOM.
- The click that opened a menu still doesn't close it, with a host that draws in a microtask.

Done: the click is judged when it begins, in the capture phase, and the close comes at the document, or as soon as a listener of the page stops the click. So the close still comes after the page's own action, as before.
