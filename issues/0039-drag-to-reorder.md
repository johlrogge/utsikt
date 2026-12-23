---
status: open
---

# Drag to reorder, as a recipe

Asked by MDMA (question 799), quoted in part as data:

> 1. Drag to reorder a row by its handle (pointer capture, a drop line following the pointer, autoscroll near the edges, Esc cancels).

## Design (architect)

The handle's `pointerdown` records the index, `clientY` and the row's height; each `pointermove` gives a position, and `update` works out the drop index, for rows of one height. The drop line is a class on the row at that index. Rows move only on `pointerup`, since moving a node releases capture. Autoscroll is an effect on the page's own root, with a `tick` each frame while the pointer is near an edge. Esc through #38.

## Done when

- A README recipe, with tests that drive ticks by hand. 0 lines in `src`; needs #35 and #38.
