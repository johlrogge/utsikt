---
status: open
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
