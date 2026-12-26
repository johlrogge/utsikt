---
status: done
---

# Focus from the state on a row the draw creates

From MDMA (question 1258, quoted): "`{ when }` only asks for focus on a draw that keeps the element (view.ts:271-273). MDMA's Up next (#274) steps the focus to a row that isn't drawn yet (paging; later PageDown into a windowed list's undrawn rows), so it draws the row and then asks for focus one frame later through its own scheduled action. Could a `{ when }` on an element the draw creates also ask, when that token is new in this draw (or an explicit opt-in like `{ when, onCreate: true }`)? Not urgent; the workaround works."

This changes a rule of #46 (focus from the state), which the operator decided: new elements don't ask. The reason was that a list drawn anew must not take the focus from where it is.

## Plan (the operator: yes, build it, question 1259)

- The renderer remembers the `when` tokens of the last draw, all of them in one set. An element the draw creates asks too, when its token wasn't in that set: the token is new, so the state asked. A list drawn anew with old tokens doesn't ask. A kept element asks as now, when its own token changed.
- The first draw has no last draw: there, created elements don't ask, as now (`"on-create"` is for that).
- The rest of #46 stays: the last asker in document order wins, never one behind a modal.
- About 15 lines in src (built: +18 −3 in reconcile.ts, the tokens of a row a memo skips counted too); tests in tests/focus_test.ts; the README's "Focus from the state" and the windowed rule ("a row must be drawn in the draw before it takes the focus") are rewritten.

## Done when

- A step of the focus to an undrawn row, by paging or in a windowed list, focuses it in the draw that creates it, tested in the fake DOM.

## Built

The README's long list keeps only the focused and the dragged row now; `tests/windowed_test.ts` follows it, and its Home, PageUp, PageDown and End tests focus rows the key's draw creates. Two tests of #46 that encoded "a new element doesn't ask" now use a token the draw before had.
