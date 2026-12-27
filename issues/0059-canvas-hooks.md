---
status: done
roadmap: console
---

# Canvas: an element the page draws itself

From MDMA (question 1422, ask 3, quoted): "Canvas hooks (mount, update, unmount, with per-node memory; ADR-068 §2 names it): for the waveform overview strip in the preview deck and the beat-grid editor's zoomed view. These gate MDMA's last slices; not urgent."

## Design (the architect's; the operator: yes as designed, memory now, build now, question 1427)

- A `canvas` element takes a required `paint: paint(draw, data)`, where `draw(g, data, size)` draws in CSS pixels on a cleared canvas. The renderer calls it when `draw` or `data` changes by reference, the same rule as `memo`, and when the canvas's size changes (the one ResizeObserver, as `watch.resized`). Nothing is painted before the first size.
- The renderer owns the backing size and `devicePixelRatio` (a new `HostViewport.devicePixelRatio`); the page can't set `width` or `height`, so it can't blank the canvas by accident. A draw that throws is tried again on the next draw; a canvas without a 2d context throws.
- Pointer input through `on` and `capture`, as today. Painting is synchronous in the draw and in the resize callback, not a frame later.
- Ruled out: mount/update/unmount hooks on any element (removal needs nothing, since nothing is held); repainting every frame for a playhead (a separate element over the canvas, moved by a custom property); WebGL; a `devicePixelRatio` that changes while the page is open.
- Per-node memory (MDMA's ask), now: `draw` gets what it returned last time for this node (`undefined` the first time, and after the node is new) and returns the next. The canvas is still cleared before every paint, so memory holds caches, not pixels.
- Fake DOM: `width`, `height` and `getContext("2d")` with a recording context (`el.drawn`); `doc.viewport.devicePixelRatio`.
- About 60 lines in src, 35 in tests/dom.ts, a README section.

Example, MDMA's waveform strip:

```ts
const strip = (g: CanvasRenderingContext2D, peaks: Float32Array, { width, height }: Size) => {
  const step = peaks.length / width;
  for (let x = 0; x < width; x++) {
    const p = peaks[Math.floor(x * step)]!;
    g.fillRect(x, (height - p * height) / 2, 1, p * height);
  }
};
h("canvas", { role: "img", "aria-label": "Waveform", paint: paint(strip, deck.peaks) });
```

ADR-068 §2 wasn't readable from here; the design rests on the issue and MDMA's earlier asks (#10).

## Cost

- src: +100 lines net (src/reconcile.ts +67 −5, src/view.ts +39 −1): `Paint`, `paint`, the `canvas` tag, `HostCanvas`, `HostViewport.devicePixelRatio`; the paint rides on the `resize` observer and on `patch`, and `forget` drops it.
- tests/dom.ts +22 (backing size, recording context, `hasContext`, `devicePixelRatio`); tests/paint_test.ts, 11 tests; a README section "Canvas"; the site's example `site/wave.ts`, a sine wave whose cycles change with two buttons (+49 lines, +17 in page, build and CSS).
- Over the design's 60 lines in src: 18 of the 106 added are comments, and about 15 more are the formatter's line breaks of the `Paint` and `paint` signatures.
