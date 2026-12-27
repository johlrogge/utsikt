---
status: done
roadmap: console
---

# A viewport watcher told after a sibling root's draw

From MDMA (question 1422, ask 1, quoted): "Re-measure a watch.viewport after ANY root's draw on the same frame queue, not only its own renderer's. Today a sibling root above a windowed list that changes height (e.g. Up next above Recently played on #/queue after a big Clear) leaves the list's window stale until the next scroll or resize. Wanted before MDMA's S5.2." MDMA's console page is a stack of sibling roots on one frame queue (#262 there).

## Plan (the operator: yes, build it, question 1425)

- The frame queue (#54) carries the news: `Frames` gets `changed()`, which a renderer calls after a draw that wrote (#56), and every renderer on that queue that has viewport watchers measures them in the next frame. A renderer listens to the queue only while it has watchers, so a page with none pays nothing.
- One rule, as for one root: a draw that changed something is followed by a measure; now on the whole queue, since roots on one queue share one page.
- About 10 lines in src; tests with two renderers on one queue; a sentence in "A long list in a page that scrolls".

## Done when

- A root above a windowed list that changes height in its draw gives the list its new `top` in the next frame, tested with two renderers on one queue.

## Cost

- src: +30 lines (40 added, 10 removed): src/frame.ts +12, src/reconcile.ts +18, of which `subscribed`, the one toggle for "only while" that `toggled` now uses too, is most.
- `Frames` gets `changed()` and `onChanged(listener)`, which returns the unsubscribe; each subscription is its own, even of the same function. A renderer's draw that wrote calls `queue.changed()` in place of telling its own watchers; a renderer listens with its `tell` only while it has viewport watchers, so its own watchers and a sibling's are measured by one rule, in one frame.
- A renderer without `frames` has its own queue and behaves as before.
- Tests: a sibling root above a windowed list, a draw that writes nothing, listening only while watching (render([]) unsubscribes), and `changed`/`onChanged` on the queue.
