---
status: done
---

# Focus moved by the renderer doesn't scroll the page

From MDMA (question 1293, finding 3, quoted): "`refocus`/`focusIn` call `focus()` without `{ preventScroll: true }`. When a windowed list drops the focused row and focus moves to a nearby one, the page scrolls away from where the user is (we saw 813 → 178 px). Should those use preventScroll?"

## Plan (the operator: yes, build it, question 1294)

- Every focus the renderer moves on its own uses `preventScroll`: after a dropped element (refocus), into an opening overlay (its first element), and back to an overlay's opener when it closes. The user is where they are; an overlay is drawn where it shows. Focus asked from the state (#46) keeps its scroll to the nearest edge, as it was asked for.
- Tab inside a modal stays a plain `focus()`, which scrolls as the browser's own Tab does.
- One helper for the quiet focus, 3 lines net in `src`; the fake DOM records `preventScroll` already (`focusCalls`), so the tests check it.

## Done when

- A dropped focused row moves the focus to a neighbour without scrolling, and an overlay's open and close don't scroll, tested.
