---
status: done
---

# Autoscroll while a drag lasts

For drag to reorder (#39). Decided by the operator (question 804): utsikt owns it, the page never touches the DOM.

## Design

- `autoscroll: { edge, scrolled }` on the scrolling element, drawn only while a drag lasts. `edge` is in px; `scrolled: (by: number) => A | null` tells the page how far it scrolled, so that a drop index that depends on the scroll can follow while the pointer stands still.
- While an element has the field, the renderer keeps the last pointer `clientY` (a document `pointermove` listener, added only then) and runs one frame loop: each frame, near the top or bottom edge of the element's rect, it scrolls the element, faster the nearer the edge, and dispatches `scrolled` with the distance. The loop and the listener stop when no element has the field.
- Frames come from `HostDocument.frame?(callback)`, falling back to `requestAnimationFrame`; `tests/dom.ts` gives a frame clock that the test drives by hand.

## Done when

- Tests in memory, frames driven by hand: scrolls near each edge, not in the middle, stops when the field goes, a page drawn empty leaves no loop or listener.

About 30 lines in `src`.

Done: `autoscroll: { edge, scrolled? }` on any element. Up to 20px a frame, linear in the nearness to the edge, clamped to the scroll range; `scrolled` only when it moved. The pointer's `clientY` comes from a capture-phase document `pointermove`. `HostElement` needs `getBoundingClientRect`, `scrollTop`, `scrollHeight` and `clientHeight`; `HostDocument` has an optional `frame`, and `tests/dom.ts` a `tick()`.
