import assert from "node:assert/strict";
import { renderer } from "../src/reconcile.ts";
import { type View, viewsOf } from "../src/view.ts";
import { FakeDocument, type FakeElement } from "./dom.ts";

type Action =
  | { type: "scrolled"; by: number }
  | { type: "moved"; list: string; by: number }
  | { type: "dropped" };
const h = viewsOf<Action>();

function setup(then: (action: Action) => void = () => {}) {
  const doc = new FakeDocument();
  const root = doc.createElement("main");
  const actions: Action[] = [];
  const render = renderer<Action>(root, doc, (action) => {
    actions.push(action);
    then(action);
  });
  return { doc, root, actions, render };
}

// A list with an edge of 40px, while a drag lasts.
const list = (dragging: boolean): View<Action> =>
  h(
    "ul",
    {
      class: "tracks",
      autoscroll: dragging
        ? { edge: 40, scrolled: (by) => ({ type: "scrolled", by }) }
        : undefined,
    },
    h("li", { capture: "pointer", on: { pointerdown: { type: "dropped" } } }),
  );

// The list is 200px high from y 100 on screen, with 1000px to scroll through.
function shown(root: FakeElement, at = 0): FakeElement {
  const ul = root.all("ul")[at]!;
  ul.rect = { x: 0, y: 100, width: 300, height: 200 };
  ul.scrollHeight = 1000;
  ul.clientHeight = 200;
  return ul;
}

const move = (doc: FakeDocument, clientY: number) =>
  doc.dispatch(null, "pointermove", { clientY });

const pointerMoves = (doc: FakeDocument) =>
  [...doc.capturing, ...doc.listeners].filter((l) => l.type === "pointermove");

Deno.test("near the bottom it scrolls down, and near the top up", () => {
  const { doc, root, actions, render } = setup();
  render([list(true)]);
  const ul = shown(root);
  move(doc, 290);
  doc.tick();
  doc.tick();
  assert.equal(ul.scrollTop, 30);
  move(doc, 110);
  doc.tick();
  assert.equal(ul.scrollTop, 15);
  assert.deepEqual(actions, [
    { type: "scrolled", by: 15 },
    { type: "scrolled", by: 15 },
    { type: "scrolled", by: -15 },
  ]);
});

Deno.test("the step grows to 20px at the edge, and stays there beyond it", () => {
  const { doc, root, actions, render } = setup();
  render([list(true)]);
  shown(root);
  for (const y of [270, 280, 300, 400]) {
    move(doc, y);
    doc.tick();
  }
  assert.deepEqual(
    actions,
    [5, 10, 20, 20].map((by) => ({ type: "scrolled", by })),
  );
});

Deno.test("in the middle, or before the pointer moves, nothing scrolls", () => {
  const { doc, root, actions, render } = setup();
  render([list(true)]);
  const ul = shown(root);
  doc.tick();
  move(doc, 200);
  doc.tick();
  assert.equal(ul.scrollTop, 0);
  assert.deepEqual(actions, []);
  assert.equal(doc.frames.length, 1);
});

Deno.test("at either end it stops, with no scrolled", () => {
  const { doc, root, actions, render } = setup();
  render([list(true)]);
  const ul = shown(root);
  move(doc, 120);
  doc.tick();
  ul.scrollTop = 790;
  move(doc, 300);
  doc.tick();
  doc.tick();
  assert.equal(ul.scrollTop, 800);
  assert.deepEqual(actions, [{ type: "scrolled", by: 10 }]);
});

Deno.test("a captured pointer's moves count, even when a handler stops them", () => {
  const { doc, root, actions, render } = setup();
  render([
    h(
      "ul",
      {
        autoscroll: { edge: 40, scrolled: (by) => ({ type: "scrolled", by }) },
      },
      h("li", { capture: "pointer", on: { pointerdown: { type: "dropped" } } }),
    ),
  ]);
  const ul = shown(root);
  const li = root.all("li")[0]!;
  li.addEventListener("pointermove", (e) => e.stopPropagation());
  li.pointer("pointerdown", { clientY: 200 });
  li.pointer("pointermove", { clientY: 310 });
  doc.tick();
  assert.equal(ul.scrollTop, 20);
  assert.deepEqual(actions, [{ type: "dropped" }, {
    type: "scrolled",
    by: 20,
  }]);
});

Deno.test("a scrolled that gives null scrolls all the same", () => {
  const { doc, root, actions, render } = setup();
  render([h("ul", { autoscroll: { edge: 40, scrolled: () => null } })]);
  const ul = shown(root);
  move(doc, 300);
  doc.tick();
  assert.equal(ul.scrollTop, 20);
  assert.deepEqual(actions, []);
});

Deno.test("near the top the step grows to 20px too, and stays there above it", () => {
  const { doc, root, actions, render } = setup();
  render([list(true)]);
  shown(root).scrollTop = 100;
  for (const y of [130, 120, 100, 0]) {
    move(doc, y);
    doc.tick();
  }
  assert.deepEqual(
    actions,
    [-5, -10, -20, -20].map((by) => ({ type: "scrolled", by })),
  );
});

// Lists `a` and `b`, each with its own action, and `b` with or without the field.
const lists = (b: "scrolling" | "still" | "gone"): View<Action>[] => {
  const one = (list: string, scrolls: boolean) =>
    h("ul", {
      key: list,
      autoscroll: scrolls
        ? { edge: 40, scrolled: (by) => ({ type: "moved", list, by }) }
        : undefined,
    });
  return [one("a", true), ...(b === "gone" ? [] : [one("b", b !== "still")])];
};

Deno.test("two lists near their edges scroll in the same frame", () => {
  const { doc, root, actions, render } = setup();
  render(lists("scrolling"));
  shown(root, 0);
  shown(root, 1);
  move(doc, 300);
  doc.tick();
  assert.deepEqual(actions, [
    { type: "moved", list: "a", by: 20 },
    { type: "moved", list: "b", by: 20 },
  ]);
});

for (const b of ["gone", "still"] as const) {
  Deno.test(`a list that the first's scrolled leaves ${b} is not scrolled`, () => {
    const { doc, root, actions, render } = setup(() => render(lists(b)));
    render(lists("scrolling"));
    shown(root, 0);
    const second = shown(root, 1);
    move(doc, 300);
    doc.tick();
    assert.equal(second.scrollTop, 0);
    assert.deepEqual(actions, [{ type: "moved", list: "a", by: 20 }]);
    assert.equal(doc.frames.length, 1);
  });
}

Deno.test("autoscroll is optional, and may be given as undefined", () => {
  h("ul", { autoscroll: undefined, watch: undefined, style: undefined });
  h("button", { type: "button", focus: undefined, capture: undefined });
  h("div", { keys: undefined, overlay: undefined });
  // @ts-expect-error scrolled is required
  h("ul", { autoscroll: { edge: 40 } });
});

Deno.test("when the field goes, the loop and the listener stop", () => {
  const { doc, root, actions, render } = setup();
  render([list(true)]);
  const ul = shown(root);
  move(doc, 300);
  doc.tick();
  render([list(false)]);
  assert.deepEqual(pointerMoves(doc), []);
  move(doc, 300);
  doc.tick();
  assert.equal(doc.frames.length, 0);
  assert.equal(ul.scrollTop, 20);
  assert.deepEqual(actions, [{ type: "scrolled", by: 20 }]);
});

Deno.test("back again, it waits for a new pointer position", () => {
  const { doc, root, actions, render } = setup();
  render([list(true)]);
  shown(root);
  move(doc, 300);
  render([list(false)]);
  render([list(true)]);
  doc.tick();
  assert.deepEqual(actions, []);
  assert.equal(doc.frames.length, 1);
});

Deno.test("an action that ends the drag ends the loop", () => {
  let dragging = true;
  const { doc, root, actions, render } = setup(() => {
    dragging = false;
    render([list(dragging)]);
  });
  render([list(dragging)]);
  shown(root);
  move(doc, 300);
  doc.tick();
  doc.tick();
  assert.deepEqual(actions, [{ type: "scrolled", by: 20 }]);
  assert.equal(doc.frames.length, 0);
  assert.deepEqual(pointerMoves(doc), []);
});

Deno.test("a list removed, or a page drawn empty, leaves no loop or listener", () => {
  const { doc, render } = setup();
  render([h("div", {}, list(true))]);
  render([h("div", {})]);
  doc.tick();
  assert.equal(doc.frames.length, 0);
  assert.deepEqual(pointerMoves(doc), []);
  render([list(true)]);
  render([]);
  doc.tick();
  assert.equal(doc.frames.length, 0);
  assert.deepEqual(pointerMoves(doc), []);
});

Deno.test("a page drawn empty first asks for no frame", () => {
  const { doc, render } = setup();
  render([]);
  assert.equal(doc.frames.length, 0);
  assert.deepEqual(pointerMoves(doc), []);
});
