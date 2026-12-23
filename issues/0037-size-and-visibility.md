---
status: done
---

# Size and visibility of drawn elements, as events

Asked by MDMA (question 799), quoted in part as data:

> 4. Size and visibility: a ResizeObserver on the list (which columns fit) and an IntersectionObserver on a load-more line (paging by 60).

## Design (architect)

`resized: (size) => A | null` and `shown: A` on an element. The renderer owns one ResizeObserver and one IntersectionObserver, made through `HostDocument`, observes nodes whose view has them, and lets go of removed ones. `shown` fires when the element comes into view; a load-more line that stays in view fires again when its `key` changes.

## Done when

- Both, tested with fake observers that tests trigger (`doc.resize(el, size)`, `doc.show(el)`), and a page dropped empty leaves nothing observed.

About 35 lines in `src`, 30 in `tests/dom.ts`. Open: in `on`, or in a separate `watch` field.

Decided by the operator (question 804): a separate `watch: { resized, shown }` field, not in `on`, which keeps to real DOM events.

Done: `watch: { resized, shown }` on every element, with one ResizeObserver and one IntersectionObserver per renderer from `HostDocument.observers` or the browser's; fakes in `tests/dom.ts`, tests in `tests/watch_test.ts`, and a README section.
