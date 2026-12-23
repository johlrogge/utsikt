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

Left open: the close doesn't come when the click is stopped before utsikt's listener, in a capture listener on `window`, or with `stopImmediatePropagation` in one on the document added before this renderer began to listen, which is when its first overlay opened. Nor when it is stopped between the document and the first element with a click action. With click actions nested, the innermost one's comes before the close and the others' after it.
