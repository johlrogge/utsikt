---
status: done
---

# A viewport watcher told after a draw moves its element

From MDMA (question 1268, quoted): "`watch.viewport` re-reads only on the window's scroll and resize. In MDMA, content above a windowed list changes height without a scroll: a filter bar, a Now playing block, an artist's album grid above the tracks, a header redrawn when the list narrows. The list's `top` then stays wrong until the next scroll, and rows go missing when the shift is bigger than the overscan. Could a viewport watcher also be told in the frame after any draw of its root? One rect read per watcher per draw, and an action only when the page's handler gives one." Users: MDMA's library, collection pages, Up next and Recently played (#274 S3); it gates S3.4. The review of #49 (a windowed list in a page that scrolls) named this gap.

## Plan (the operator: yes, build it, question 1269)

- After every draw, while any element watches `viewport`, each watcher is measured in the next frame, with the same frame as scroll and resize: one frame, one rect read per watcher.
- Each watcher remembers the `{ top, height }` it was last told, and is told again only when one of them changed. Without that, a draw after the action would measure again and tell the same numbers, a draw every frame for ever. Scroll and resize go through the same rule, so a scroll that doesn't move the element's top gives no action.
- Not heard: a change of height without a draw, such as an image that loads above the list. Overscan covers that, or the page draws when it loads.
- About 10 lines in src (built: 10 net; the draw that starts a watcher asks for its frame, so `tell` lost its list); tests in tests/viewport_test.ts; the README section "A long list in a page that scrolls" changes its "only scroll and resize" sentence.

## Done when

- Content above a windowed list that changes height in a draw gives the list its new `top` in the next frame, once, tested in the fake DOM.
