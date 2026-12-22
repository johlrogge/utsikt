---
status: done
---

# One way to write keyboard shortcuts on fields

VISION says keyboard use behaves the same on every page. Ludwig's page writes `isCtrlEnter`, `sendOnCtrlEnter` and `replyOnCtrlEnter` itself and uses them in three fields. They check only `ctrlKey`, so Cmd+Enter does nothing on a Mac, and the next page would write the same thing in its own way.

## Done when

- `view.ts` has a small typed helper, such as `onKey({ "Mod+Enter": action })`, that gives a `keydown` handler. `Mod` is Ctrl, or Cmd on a Mac. Any other key gives `null`.
- Tests of the modifiers, in memory.
- Ludwig's page drops its three functions for the helper. A hint such as "Ctrl+Enter sends" stays the page's own text.

Size: about 15–25 lines, plus about 30 lines of tests. Ludwig's own code is short and works, so what this gives is consistency. If keyboard shortcuts turn out to belong to the page after all, this is the first issue to drop.

Built as `onKey` in `src/keys.ts`. Goes with v0.5.0.
