---
status: doing
---

# A shared, copy-on-write collection for big lists

The operator (message 802): a library can hold tens of thousands of rows, shared among views; a collection like an iterator, with a way to tell that its contents changed, pagination and sorted views, cheap to clone and safe to share, like Rust's Cow.

## Scoped (architect, 2026-12-23)

In JavaScript the garbage collector makes sharing free; what is left is that no one changes a shared row. Readonly row types, frozen if wanted, make sharing safe. Copying an array of 20,000 references takes well under a millisecond, and an edit `{ ...t, liked: true }` keeps every other row the same object. Identity is the change signal: a hash costs O(n) on every check. A window is `rows.slice(a, b)`, which keeps the rows, so `memo` (#33) per row still skips them. A sorted or filtered view is `derived(fn)`, which recomputes only when its source is a new reference, about 8 lines the page can write.

So most of the idea is a convention plus `memo`. A real collection would add stable chunks, for `memo` per chunk: a spine of frozen chunks, and for inserts and reorders in the middle (Up next), chunks that split and merge, a small rope, about 100 lines and 150 of tests. One wrapper element per chunk then needs `role="rowgroup"`, since `ul > div > li` is not valid HTML.

Recommended: nothing in utsikt now. Measure first (#33) still gates it; per-row `memo` next; a chunked `Rows` only if that still misses, and then in MDMA, moving here when a second page needs it. A README section, "Big lists: keep rows stable", comes with `memo`.

## Done when

The operator decides: whether utsikt owns data structures for the state at all (a change to VISION.md), whether measuring first still gates this, whether MDMA needs virtual scrolling of 20k rows or appending by 60 is enough, and whether its edits are mostly in place or in the middle.

Decided by the operator (question 803):

- utsikt owns view and behaviour only. For data it gives interfaces that pages implement, and helper functions that work on them, never a data structure of its own.
- Measuring first (#33) still gates this.
- Virtual scrolling is attractive; asked MDMA whether it needs it.

MDMA's answer (question 806), quoted as data:

> Likely yes, gated by the measurement, as you say. Lists: the library's tracks (production has about 900 today; #228 plans for 10k and 100k), album/artist/marked/search results (subsets of the library), playlists (tens to a few hundred rows), history (grows without bound), Up next (usually tens, up to hundreds). Heights: in the wide layout a row is one line (title nowrap), so one height per kind of row from the state; in the compact layout (narrow panel, phones) titles wrap to two lines (line-clamp 2), so heights there are only known by measuring, unless we clamp to one line, which would be Joakim's call. Today we page by 60 with an IntersectionObserver. We'll have numbers from the Up next measurement (60, the library's count, 1,000, 10,000) before deciding.

## Design (architect, 2026-12-25)

A pure helper, no renderer change. The page implements `Rows<R>`: `{ readonly length: number; slice(start, end): readonly R[] }`, which any readonly array already is; no version field, since identity is the change signal. utsikt gives `windowed(rows, window, row, gap)` in `src/windowed.ts`, where `window` is `{ top, height, row, overscan, keep }`: the list's `scrollTop` from its `scroll` event, its visible height from `watch.resized`, one fixed row height, px drawn beyond each edge, and indices drawn wherever they are (the focused row, the dragged one; −1 or out of range means none). It draws the rows in `[floor((top − overscan)/row), ceil((top + height + overscan)/row))` and the kept ones, in index order, and between runs one `gap(height, before)`: an `li` with `aria-hidden`, keyed by the row after it, so a gap never crosses a row and a kept row is never moved (which would drop its focus or pointer capture). Gaps and rows add up to `length × row`; no 0-high gap, never two in a row; `top` is clamped, so a shorter list draws its end.

- `view.ts`: `scroll` on `ul`; `aria-setsize` and `aria-posinset` on `li`. About 6 lines. `windowed.ts` about 38. `reconcile.ts` and `tests/dom.ts`: 0. Breaks nothing.
- Focus: the page keeps the focused row (from `focusin`), or a row scrolled away is removed while focused. `focus: { when }` on a kept row far away places it at its exact offset and scrolls to it with the existing code, so End on 100k rows works.
- `memo` (#33) goes on the row's content inside the `li`, not on the `li`, whose `aria-posinset` shifts on an insert above.
- Ruled out: measured heights (later: a `Heights` interface, rows in flow so the browser's scroll anchoring absorbs corrections, about 40 lines, breaking), fetching by range, find-in-page over undrawn rows, lists past the browser's height limit (about 370k rows at 48px), two-dimensional windows. Rejected: absolutely positioned rows (measured heights would need the page to write `scrollTop`), virtualization in the renderer (hides the window from the state), padding spacers (shrink what `resized` reports, can't keep a far row).
- Tests in memory: the pure helper on 100k numbers (ranges, invariants, keep, shrink, empty, height 0), and on the fake DOM: keys follow a scroll, kept nodes stay, focus stays, End on 100k, a captured row keeps its capture while the window passes.

For the operator: lift q803's measure-first gate for #40 (100k rows as nodes won't pass), keep it for nothing else; compact layout as a fixed two-line height (recommended), a one-line clamp, or measured heights later; rows all in memory in the first slice (MDMA to confirm); one height per list; the names `windowed`, `Rows`, `Window`, `keep`, `overscan`.

Decided by the operator (question 1061): build it, lifting the measure-first gate for #40; compact rows get a fixed two-line height; one height per list; the names `windowed`, `Rows`, `Window`, `keep`, `overscan`, in `src/windowed.ts`. The first slice assumes all rows are in memory (asked MDMA, question 1062).
