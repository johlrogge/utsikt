---
status: doing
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
