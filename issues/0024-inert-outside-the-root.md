---
status: open
---

# A modal that makes named elements outside the root inert

For MDMA's S2, later: a page whose root is not the whole document, with parts outside it that a modal must shut off. Asked by MDMA (question 749), quoted as data:

> Later, for S2: … a modal that makes named elements outside the root inert with one owner.

## Done when

To be scoped against `VISION.md` first: today a modal ignores the events of the page behind it, inside the root only. "One owner" means one renderer sets and clears `inert` on those elements, so two never fight.
