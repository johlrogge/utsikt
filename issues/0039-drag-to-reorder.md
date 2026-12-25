---
status: done
needs: [38, 43]
---

# Drag to reorder, as a recipe

Asked by MDMA (question 799), quoted in part as data:

> 1. Drag to reorder a row by its handle (pointer capture, a drop line following the pointer, autoscroll near the edges, Esc cancels).

## Design (architect)

The handle's `pointerdown` records the index, `clientY` and the row's height; each `pointermove` gives a position, and `update` works out the drop index, for rows of one height. The drop line is a class on the row at that index. Rows move only on `pointerup`, since moving a node releases capture. Autoscroll is an effect on the page's own root, with a `tick` each frame while the pointer is near an edge. Esc through #38.

## Done when

- A README recipe, with tests that drive ticks by hand. 0 lines in `src`; needs #35 and #38.

MDMA (question 801): its rows differ in height in compact lists, where a title wraps to two lines. So the drop index comes from the rows' own rects, read by the list's handler from its `currentTarget`'s children at the moment of the event, if the operator allows handlers to read layout.

Decided by the operator (question 804): rows of different heights report their height through `watch.resized` (#37), the heights live in the state, and `update` works out the drop index from them; "could work, keep it lean". Autoscroll is utsikt's: the view marks the scrolling element with `autoscroll: { edge }` while a drag lasts, and utsikt scrolls it each frame through the Host's schedule and gives a `scrolled` action, about 30 lines, tested with a frame clock driven by hand. The page never touches the DOM. Needs its own issue when it is built.

Done: the README recipe "Drag to reorder", run end to end by `tests/drag_test.ts`. The handle captures the pointer, and the dragged row's handle hears its moves, up, cancel and lost capture. Rows tell their heights with `watch.resized`; the drop index is worked out from them, the pointer's distance and the autoscroll's. The drag holds the row's id, so a row that goes mid-drag ends it. 1 line in `src`: an `li` can be an overlay, so the list is a `ul`.
