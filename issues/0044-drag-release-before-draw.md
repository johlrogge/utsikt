---
status: doing
---

# Drag recipe: a release before the next draw leaves the drag stuck

Found by MDMA (question 988, #274), quoted as data:

> with pointerup/pointercancel/lostpointercapture only on the dragged row's handle, a quick press released before the next draw leaves the drag stuck (the release lands on a handle that has no listener yet). We put those three on every handle; the page ignores pointers that aren't its drag's.

## Done when

- The README recipe puts `pointerup`, `pointercancel` and `lostpointercapture` on every handle, and `update` ignores a pointer that isn't the drag's (it already filters on `pointerId`).
- A test: press and release with no draw between them ends the drag. 0 lines in `src`.
