---
status: done
---

# A page survives a view or update that throws

Ludwig's page froze: its view threw on every draw, and the page went on taking keystrokes but never redrew, with nothing on the page to say so. Ludwig's coordinator reported it (question 198 from the repo ludwig):

> A page on utsikt froze in Ludwig: its view threw (an older page's code met a newer view), the exception came out of the reconciler on every draw, and the page went on taking keystrokes but never redrew, without a word.

Today `start` already draws again on the next change, since it clears `scheduled` before it draws. What is missing is that an error is never handled: a throwing `update` escapes into the event handler, and a throwing `view` or reconciler escapes into `schedule`, with no hook for the page to show it.

## Done when

- An `update` that throws keeps the state it had, runs no effects, and reports the error.
- A `view` that throws keeps the last good DOM and reports the error. The next change draws again.
- The reconciler throwing part way through a draw leaves no half-patched bookkeeping: the next draw sets the page right. (Built without a rebuild: only the attribute record could fall behind the node, and it now never holds less than the node may have, so the focus is kept.)
- `Host` has an optional `report(error)`. Without it, errors go to `console.error`. Never is an error swallowed.
- Tests, in memory, for each case. Ludwig's page uses `report` to show the error.

Goes with v0.4.0.
