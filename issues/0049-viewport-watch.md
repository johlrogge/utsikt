---
status: done
---

# A windowed list in a page that scrolls

From MDMA (question 1199, quoted): "A windowed list inside a page that scrolls: the document scrolls, not the `ul`, under a sticky header. `windowed`'s `top` and `height` need the list's offset under the viewport's top and the viewport's height, on window scroll and resize, as an action once per frame, e.g. `watch: { viewport: ({ top, height }) => A }` on the `ul`." Users: MDMA's Up next (#274) and library (#228, thousands of rows). Not urgent; MDMA pages by 60 rows meanwhile. The operator chose this on MDMA's side (MDMA question 1195).

## Plan (the operator: yes, build it, question 1200)

- `watch.viewport: (seen: { top: number; height: number }) => A | null` on any element, beside `resized` and `shown`. `top` is how far the viewport's top is below the element's top (`-rect.top`), `height` the viewport's height: just what `windowed`'s `Window` takes, which clamps both.
- The renderer listens to the window's scroll and resize once, while any element watches, and gives each watcher one action per frame (through `frame`), and one when it starts watching.
- A sticky header: the app adds its height to `top`, or overscan covers it; no option for it.
- Host: `HostDocument` gets an optional `viewport: HostViewport` (`innerHeight`, and the listeners of `HostTarget`, which the document now shares), the browser's window without it; an element that watches with neither throws. Only scroll and resize are heard: a list moved by content above it is told at the next one. The fake DOM has `doc.viewport`, with `scroll(y)` and `resize(height)`; an element's `rect` is its place in the page, less the window's scroll.
- Built: 67 lines in src (net), plus tests/viewport_test.ts and a README section "A long list in a page that scrolls".

## Done when

- A windowed list whose page scrolls draws the right rows on scroll and resize, tested in the fake DOM, and the README shows it.
