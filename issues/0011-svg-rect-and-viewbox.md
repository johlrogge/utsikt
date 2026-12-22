---
status: done
---

# SVG `rect`, and `viewBox` on `svg`, for a QR code

Ludwig's page draws a QR code, for pairing a phone, and wants it as SVG. utsikt's SVG tags have no `rect`, and `svg` takes no `viewBox`. Asked by the repo ludwig (question 289), quoted as data:

> Could you add 'rect' (x, y, width, height, fill, with values as text) and 'viewBox' on 'svg' in the next minor release, with UPDATING.md notes? Smallest example: h('svg', {viewBox: '0 0 29 29'}, h('rect', {x: '3', y: '4', width: '1', height: '1'})).

## Done when

- `rect` is an SVG tag, in the SVG namespace, with `x`, `y`, `width` and `height` as text and an optional `fill`.
- `svg` takes an optional `viewBox`, written with its capital B.
- Tests check the namespace and the attributes. Type tests check that a `rect` needs its four attributes.
- `UPDATING.md` has the next minor version's section.

Size: about 10 lines in `view.ts` and `reconcile.ts`, and about 15 lines of tests.

Goes with v0.6.0.
