import assert from "node:assert/strict";
import { renderer } from "../src/reconcile.ts";
import {
  memo,
  paint,
  type Size,
  type View,
  viewsOf,
  type Watch,
} from "../src/view.ts";
import { FakeDocument, type FakeElement } from "./dom.ts";

type Action =
  | { type: "pressed"; x: number }
  | { type: "fits"; width: number }
  | { type: "seen"; top: number }
  | { type: "closed" };
const h = viewsOf<Action>();

function setup() {
  const doc = new FakeDocument();
  const root = doc.createElement("main");
  const actions: Action[] = [];
  const render = renderer<Action>(root, doc, (a) => void actions.push(a));
  const canvas = () => root.all("canvas")[0]!;
  return { doc, root, actions, render, canvas };
}

// Draws a bar per value, and counts its paints in what it returns.
const bars = (
  g: CanvasRenderingContext2D,
  values: readonly number[],
  { height }: Size,
  last: number | undefined,
): number => {
  values.forEach((v, x) => g.fillRect(x, height - v, 1, v));
  return (last ?? 0) + 1;
};

const strip = (values: readonly number[]): View<Action> =>
  h("canvas", { role: "img", paint: paint(bars, values) });

// What every paint does: the backing size set, which resets the context and clears the
// canvas, the scale, and then what `draw` did.
const painted = (
  ratio: number,
  { width, height }: Size,
  ...drawn: unknown[]
) => [
  ["width", Math.round(width * ratio)],
  ["height", Math.round(height * ratio)],
  ["scale", ratio, ratio],
  ...drawn,
];

Deno.test("nothing is painted before the canvas has a size", () => {
  const { render, canvas } = setup();
  render([strip([1, 2])]);
  render([strip([3])]);
  assert.deepEqual(canvas().drawn, []);
  assert.equal(canvas().width, 0);
});

Deno.test("the first size paints, in CSS pixels on a backing size in device pixels", () => {
  const { doc, render, canvas } = setup();
  doc.viewport.devicePixelRatio = 2;
  render([strip([4])]);
  doc.resize(canvas(), { width: 100.4, height: 10 });
  assert.equal(canvas().width, 201);
  assert.equal(canvas().height, 20);
  assert.deepEqual(
    canvas().drawn,
    painted(2, { width: 100.4, height: 10 }, ["fillRect", 0, 6, 1, 4]),
  );
});

Deno.test("new data paints again, in the draw; the same references don't", () => {
  const { doc, render, canvas } = setup();
  const values = [1];
  render([strip(values)]);
  doc.resize(canvas(), { width: 10, height: 10 });
  canvas().drawn.length = 0;
  render([strip(values)]);
  assert.deepEqual(canvas().drawn, []);
  render([strip([2])]);
  assert.deepEqual(
    canvas().drawn,
    painted(1, { width: 10, height: 10 }, ["fillRect", 0, 8, 1, 2]),
  );
});

Deno.test("new data paints in device pixels too, the context reset as at a size", () => {
  const { doc, render, canvas } = setup();
  doc.viewport.devicePixelRatio = 2;
  render([strip([1])]);
  doc.resize(canvas(), { width: 10.3, height: 10 });
  render([strip([2])]);
  assert.deepEqual(canvas().drawn, [
    ...painted(2, { width: 10.3, height: 10 }, ["fillRect", 0, 9, 1, 1]),
    ...painted(2, { width: 10.3, height: 10 }, ["fillRect", 0, 8, 1, 2]),
  ]);
  assert.equal(canvas().width, 21);
});

Deno.test("a hidden canvas is painted at 0 by 0", () => {
  const { doc, render, canvas } = setup();
  render([strip([1])]);
  doc.resize(canvas(), { width: 10, height: 10 });
  doc.resize(canvas(), { width: 0, height: 0 });
  assert.deepEqual(
    canvas().drawn.slice(-4),
    painted(1, { width: 0, height: 0 }, ["fillRect", 0, -1, 1, 1]),
  );
});

Deno.test("a paint is no write: a draw that only paints measures no viewport", () => {
  const { doc, actions, render, canvas } = setup();
  doc.viewport.innerHeight = 600;
  const view = (values: readonly number[]) => [
    h("ul", { watch: { viewport: ({ top }) => ({ type: "seen", top }) } }),
    strip(values),
  ];
  render(view([1]));
  doc.tick();
  doc.resize(canvas(), { width: 10, height: 10 });
  render(view([2]));
  assert.equal(canvas().drawn.filter(([name]) => name === "scale").length, 2);
  assert.deepEqual(doc.frames, []);
  assert.deepEqual(actions, [{ type: "seen", top: -0 }]);
});

Deno.test("a canvas inside an overlay is painted", () => {
  const { doc, render, canvas } = setup();
  const view = (values: readonly number[]) =>
    h(
      "div",
      { overlay: { kind: "modal", close: { type: "closed" } } },
      h("button", { type: "button" }, "Close"),
      strip(values),
    );
  render([view([1])]);
  doc.resize(canvas(), { width: 10, height: 10 });
  render([view([2])]);
  assert.deepEqual(canvas().drawn, [
    ...painted(1, { width: 10, height: 10 }, ["fillRect", 0, 9, 1, 1]),
    ...painted(1, { width: 10, height: 10 }, ["fillRect", 0, 8, 1, 2]),
  ]);
});

Deno.test("a canvas whose draw throws keeps no other in the batch from its paint or watch", () => {
  const { doc, actions, render, root } = setup();
  const broken = () => {
    throw new Error("broken");
  };
  const fits: Watch<Action> = {
    resized: ({ width }) => ({ type: "fits", width }),
  };
  render([
    h("canvas", { key: 1, paint: paint(broken, 0), watch: fits }),
    h("canvas", { key: 2, paint: paint(bars, [1]), watch: fits }),
  ]);
  const [first, second] = root.all("canvas");
  first!.size = { width: 10, height: 10 };
  second!.size = { width: 20, height: 10 };
  assert.throws(() => doc.deliver(), /broken/);
  assert.deepEqual(
    second!.drawn,
    painted(1, { width: 20, height: 10 }, ["fillRect", 0, 9, 1, 1]),
  );
  assert.deepEqual(actions, [
    { type: "fits", width: 10 },
    { type: "fits", width: 20 },
  ]);
});

Deno.test("a new draw function paints again, with the same data", () => {
  const { doc, render, canvas } = setup();
  const values = [1];
  render([strip(values)]);
  doc.resize(canvas(), { width: 10, height: 10 });
  canvas().drawn.length = 0;
  const dot = (g: CanvasRenderingContext2D) => g.fillRect(0, 0, 1, 1);
  render([h("canvas", { paint: paint(dot, values) })]);
  assert.deepEqual(
    canvas().drawn,
    painted(1, { width: 10, height: 10 }, ["fillRect", 0, 0, 1, 1]),
  );
});

Deno.test("a canvas inside a skipped memo is not painted", () => {
  const { doc, render, canvas } = setup();
  const row = (values: readonly number[]) => h("li", {}, strip(values));
  const values = [1];
  render([h("ul", {}, memo("li", 1, row, values))]);
  doc.resize(canvas(), { width: 10, height: 10 });
  canvas().drawn.length = 0;
  render([h("ul", {}, memo("li", 1, row, values))]);
  assert.deepEqual(canvas().drawn, []);
});

Deno.test("a new size paints again, and the watch still hears it", () => {
  const { doc, actions, render, canvas } = setup();
  render([
    h("canvas", {
      paint: paint(bars, [1]),
      watch: { resized: ({ width }) => ({ type: "fits", width }) },
    }),
  ]);
  doc.resize(canvas(), { width: 10, height: 10 });
  canvas().drawn.length = 0;
  doc.resize(canvas(), { width: 20, height: 5 });
  assert.equal(canvas().width, 20);
  assert.deepEqual(
    canvas().drawn,
    painted(1, { width: 20, height: 5 }, ["fillRect", 0, 4, 1, 1]),
  );
  assert.deepEqual(actions, [
    { type: "fits", width: 10 },
    { type: "fits", width: 20 },
  ]);
});

Deno.test("draw gets what it returned last time for the node; a new node starts over", () => {
  const { doc, render, canvas } = setup();
  const seen: (number | undefined)[] = [];
  const counted = (
    _: CanvasRenderingContext2D,
    __: number,
    ___: Size,
    last: number | undefined,
  ) => {
    seen.push(last);
    return (last ?? 0) + 1;
  };
  const view = (n: number, key: string) =>
    h("canvas", { key, paint: paint(counted, n) });
  render([view(1, "a")]);
  doc.resize(canvas(), { width: 10, height: 10 });
  render([view(2, "a")]);
  doc.resize(canvas(), { width: 20, height: 10 });
  render([view(3, "b")]);
  doc.resize(canvas(), { width: 10, height: 10 });
  assert.deepEqual(seen, [undefined, 1, 2, undefined]);
});

Deno.test("a removed canvas is observed and painted no more", () => {
  const { doc, render, canvas } = setup();
  render([strip([1])]);
  const node = canvas();
  doc.resize(node, { width: 10, height: 10 });
  node.drawn.length = 0;
  render([]);
  assert.deepEqual(doc.resizer!.nodes, []);
  doc.resize(node, { width: 20, height: 10 });
  assert.deepEqual(node.drawn, []);
});

Deno.test("a draw that throws is tried again at the next draw, its memory kept", () => {
  const { doc, render, canvas } = setup();
  const seen: (string | undefined)[] = [];
  let fail = false;
  const flaky = (
    _: CanvasRenderingContext2D,
    data: string,
    __: Size,
    last: string | undefined,
  ) => {
    seen.push(last);
    if (fail) throw new Error("flaky");
    return data;
  };
  const view = (data: string) => h("canvas", { paint: paint(flaky, data) });
  render([view("a")]);
  doc.resize(canvas(), { width: 10, height: 10 });
  fail = true;
  assert.throws(() => doc.resize(canvas(), { width: 20, height: 10 }), /flaky/);
  fail = false;
  // The same references as the paint that threw: it is tried again, and then done.
  render([view("a")]);
  render([view("a")]);
  fail = true;
  assert.throws(() => render([view("b")]), /flaky/);
  fail = false;
  render([view("b")]);
  assert.deepEqual(seen, [undefined, "a", "a", "a", "a"]);
});

Deno.test("a canvas without a 2d context throws at its first size", () => {
  const { doc, render, canvas } = setup();
  render([strip([1])]);
  canvas().hasContext = false;
  assert.throws(
    () => doc.resize(canvas(), { width: 10, height: 10 }),
    /paint: no 2d context/,
  );
});

Deno.test("a canvas hears the pointer, and captures it", () => {
  const { actions, render, canvas } = setup();
  render([
    h("canvas", {
      paint: paint(bars, [1]),
      capture: "pointer",
      on: { pointerdown: (e) => ({ type: "pressed", x: e.clientX }) },
    }),
  ]);
  const node: FakeElement = canvas();
  node.pointer("pointerdown", { clientX: 7 });
  assert.deepEqual(actions, [{ type: "pressed", x: 7 }]);
  assert.equal(node.captured, 1);
});
