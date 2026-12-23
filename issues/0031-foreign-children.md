---
status: done
---

# An element drawn with no children keeps what the page put in it

MDMA's Up next (modular-digital-music-array#274) moves onto utsikt a frame at a time: the frame is a view, and the track rows stay plain DOM inside one element that the view always draws with a key and no children. Asked by MDMA (question 775), quoted as data:

> Today utsikt never touches the inside of such an element and keeps it across redraws, but that isn't a documented contract. Could you make it one (a README line and a test), or tell me if you'd rather we didn't rely on it? It's the seam that lets big DOM-built lists move onto utsikt a frame at a time.

## Done when

- The README says that utsikt leaves alone what it didn't draw inside an element it draws with no children, for as long as the element is kept, and a test shows it across redraws, a reorder of its siblings, and a focus inside it.

A contract for the operator to agree to: it is a seam between utsikt and code that isn't utsikt's.

Declined by the operator (question 776): utsikt makes no such promise, and a page should not rely on it. Closed without a change.
