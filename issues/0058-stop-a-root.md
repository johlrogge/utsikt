---
status: done
roadmap: console
---

# Stop an app and its root

From MDMA (question 1422, ask 2, quoted): "A root stop: start returns { dispatch, stop }; stop drops later actions, draws nothing, and releases observers, listeners and the overlay stack. MDMA has about 14 roots; it writes its own wrapper meanwhile."

## Plan (the operator: yes, build it, question 1425)

- A renderer drawn empty already releases everything: its observers, its frame loops, its document and window listeners, its overlays and the inert it set. So stopping a root is drawing it empty, one rule, and no second teardown path.
- `start` returns `{ dispatch, stop }`. `stop()` drops every later action and draw, and draws the host's empty screen once. `Host` gets `empty: Screen` (`[]` for utsikt's views).
- Breaks: `start` no longer returns the dispatch itself; a project takes `.dispatch`.
- About 10 lines in src; tests that a stopped app ignores actions and effects' dispatches, and leaves no observer, listener, frame or inert; README's "A small page" shows it.

## Done when

- A stopped root, with a watcher, an autoscroll and an open modal, leaves nothing listening, observed, queued or inert, and later actions do nothing, tested.

## Cost

- src/app.ts: +24 lines (32 added, 8 removed), src/reconcile.ts unchanged.
- `start` returns `{ dispatch, stop }` (type `Started`); `Host` gets `empty: Screen`. Breaks: a project takes `.dispatch`, and its host gives `empty: []`.
- `stop()` draws `empty` at once, not through `schedule`: a hidden page may get no frame, and a root's element may be dropped right after. It is stopped before that draw, so a blur the draw gives, a draw already scheduled, and every later action or effect's dispatch, do nothing. A second `stop` does nothing.
- A draw of `[]` already released everything: observers, the queue's `onChanged` (#57), the autoscroll loop and its pointermove listener, the viewport listeners, the overlay stack and its document listeners, and the inert from `outside`. A frame already asked for still comes once and does nothing; `Frames` can't cancel one.
