---
status: done
---

# Pointer events with capture, and a swipe recipe

Shared by drag to reorder (#39), swipe to remove and column resizers (#36), for MDMA's track rows. Asked by MDMA (question 799), quoted in part as data:

> 2. Swipe left on touch to remove a row (the row follows the finger, past a threshold it commits, a vertical move scrolls instead, the click after a swipe is swallowed).

## Design (architect)

A gesture is state. `div`, `li`, `span` and `button` give `pointerdown`, `pointermove`, `pointerup`, `pointercancel` and `lostpointercapture`; handlers read `clientX`/`clientY`, `pointerType`, `pointerId`, and the `currentTarget`'s rect. A `pointerdown` that gives an action captures the pointer on that node. The swipe's offset is state, drawn as `style: { "--swipe-dx": … }`; `touch-action: pan-y` in the page's CSS lets a vertical move scroll, and the browser's `pointercancel` drops the swipe; the click after a swipe is ignored by the state until the next `pointerdown`.

## Done when

- The events, capture, and a README recipe for the swipe, tested on the fake DOM (`pointer(el, type, init)`, a settable `rect`, `captured`).

About 12 lines in `src`, 35 in `tests/dom.ts`. Waits on the operator's answers to the design questions.

Decided by the operator (question 804): capture is an explicit field, `capture: "pointer"`, on the element; when it gets a `pointerdown` whose handler gives an action, utsikt captures. A handler reads only its own event and its own `currentTarget`'s rect (question 800); never other nodes of utsikt's DOM.

Done: `div`, `li`, `span` and `button` give the five pointer events, typed as `PointerEvent`. `capture: "pointer"` on them captures in the node's own listener, when a `pointerdown` gives an action, before the action is dispatched. `tests/dom.ts` has `el.pointer(type, init)`, which sends a captured pointer's events to its element, a touch captured by where it began, with `lostpointercapture` when it is up, cancelled or its node leaves the document; a settable `rect`; and `captured`. The README has the swipe, tested in `tests/pointer_test.ts`.
