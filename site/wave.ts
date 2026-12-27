// A canvas the page draws itself. The renderer paints it when it gets a size, when the
// size changes, and when the data is new: here the number of cycles.

import type { App } from "./app.js";
import { paint, type Size, type View, viewsOf } from "./view.js";

type Action = { type: "cycles"; by: number };

const h = viewsOf<Action>();

const wave = (
  g: CanvasRenderingContext2D,
  cycles: number,
  { width, height }: Size,
) => {
  g.beginPath();
  for (let x = 0; x <= width; x++) {
    const y = Math.sin((x / width) * cycles * 2 * Math.PI);
    g.lineTo(x, (height / 2) * (1 - 0.8 * y));
  }
  g.strokeStyle = "currentColor";
  g.stroke();
};

function view(cycles: number): View<Action>[] {
  return [
    h("canvas", {
      role: "img",
      "aria-label": `A sine wave, ${cycles} cycles`,
      paint: paint(wave, cycles),
    }),
    h("button", {
      type: "button",
      on: { click: { type: "cycles", by: -1 } },
    }, "Fewer"),
    h("button", {
      type: "button",
      on: { click: { type: "cycles", by: 1 } },
    }, "More"),
  ];
}

export const sine: App<number, Action, never, View<Action>[]> = {
  init: { state: 2, effects: [] },
  update: (cycles, { by }) => ({
    state: Math.max(1, cycles + by),
    effects: [],
  }),
  view,
};
