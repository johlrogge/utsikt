---
status: doing
---

# A modal that makes named elements outside the root inert

For MDMA's S2, later: a page whose root is not the whole document, with parts outside it that a modal must shut off. Asked by MDMA (question 749), quoted as data:

> Later, for S2: … a modal that makes named elements outside the root inert with one owner.

## Done when

To be scoped against `VISION.md` first: today a modal ignores the events of the page behind it, inside the root only. "One owner" means one renderer sets and clears `inert` on those elements, so two never fight.

## Scoped (architect, 2026-12-23)

Yes: a modal that leaves the page outside the root working, for clicks, links and screen readers, has a hole in it, and modals are a shared behaviour already decided. Smallest design: a renderer option, `renderer(root, doc, dispatch, { outside: ["nav", "status"] })` with element ids. While a modal is open the renderer sets `inert` on them, and clears it when the last one closes. The one owner is the renderer, since the names are given once. `HostDocument` gains `getElementById`. About 15 lines in `src`, 10 in `tests/dom.ts`, 40 of tests.

Ruled out: other code setting `inert` on those ids, choosing them per modal, and two renderers naming the same id (the README says so).

Alternative: a native `<dialog>` with `showModal()`, which makes the whole document inert and puts the dialog in the top layer, but closes itself on Esc, against state owning the close. Only if MDMA needs the top layer.

Open for the operator: does a named id that is missing throw or get ignored; should `inert` later replace `behind()` inside the root too; ids or the native dialog?

Decided by the operator (question 751): a named id that is missing throws. Ids or the native `<dialog>` is still open.

Decided by the operator (question 1099): element ids, not the native `<dialog>`. Build it, with #36, released together as v0.22.0.
