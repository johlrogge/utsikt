import assert from "node:assert/strict";
import { renderer } from "../src/reconcile.ts";
import { type View, viewsOf, type Watch } from "../src/view.ts";
import { FakeDocument } from "./dom.ts";

type Action =
  | { type: "fits"; columns: number }
  | { type: "more"; page: number }
  | { type: "row"; id: number; height: number };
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

// A list that says how many columns fit, with a load-more line after its pages.
const list = (pages: number, watched = true): View<Action> =>
  h(
    "div",
    { class: "list" },
    h("ul", {
      watch: watched
        ? { resized: ({ width }) => ({ type: "fits", columns: width / 100 }) }
        : {},
    }),
    h("p", {
      key: pages,
      class: "more",
      watch: { shown: { type: "more", page: pages + 1 } },
    }),
  );

const row = (id: number) =>
  h("li", {
    key: id,
    watch: {
      resized: ({ height }) =>
        height === 0 ? null : { type: "row", id, height },
    },
  });

Deno.test("resized gives the action for the element's new size", () => {
  const { doc, root, actions, render } = setup();
  render([list(1)]);
  doc.resize(root.all("ul")[0]!, { width: 300, height: 40 });
  doc.resize(root.all("ul")[0]!, { width: 500, height: 40 });
  assert.deepEqual(actions, [
    { type: "fits", columns: 3 },
    { type: "fits", columns: 5 },
  ]);
});

Deno.test("first observed, an element tells its size, and whether it is in view", () => {
  const { doc, root, actions, render } = setup();
  render([list(1)]);
  root.all("ul")[0]!.size = { width: 500, height: 40 };
  root.all("p")[0]!.inView = true;
  doc.deliver();
  doc.deliver();
  assert.deepEqual(actions, [
    { type: "fits", columns: 5 },
    { type: "more", page: 2 },
  ]);
});

Deno.test("resized may ignore a size, and gives the latest view's action", () => {
  const { doc, root, actions, render } = setup();
  const view = (id: number) =>
    h("li", {
      watch: {
        resized: ({ height }) =>
          height === 0 ? null : { type: "row", id, height },
      },
    });
  render([view(1)]);
  doc.resize(root.all("li")[0]!, { width: 10, height: 0 });
  render([view(2)]);
  doc.resize(root.all("li")[0]!, { width: 10, height: 24 });
  assert.deepEqual(actions, [{ type: "row", id: 2, height: 24 }]);
});

Deno.test("shown gives its action on coming into view, not on leaving", () => {
  const { doc, root, actions, render } = setup();
  render([list(1, false)]);
  const more = root.all("p")[0]!;
  doc.show(more);
  doc.show(more, false);
  assert.deepEqual(actions, [{ type: "more", page: 2 }]);
  doc.show(more);
  assert.deepEqual(actions.slice(1), [{ type: "more", page: 2 }]);
});

Deno.test("a line that stays in view gives shown again only as a new node", () => {
  const { doc, root, actions, render } = setup();
  render([list(1, false)]);
  const first = root.all("p")[0]!;
  doc.show(first);
  render([list(1, false)]);
  doc.show(first);
  assert.deepEqual(actions, [{ type: "more", page: 2 }]);
  render([list(2, false)]);
  const second = root.all("p")[0]!;
  assert.notEqual(second, first);
  assert.deepEqual(doc.intersector?.nodes, [second]);
  second.inView = true; // In the place of the first.
  doc.deliver();
  assert.deepEqual(actions.slice(1), [{ type: "more", page: 3 }]);
});

Deno.test("shown dropped and put back on a node in view is told again", () => {
  const { doc, root, actions, render } = setup();
  const line = (watch: Watch<Action>) => h("p", { key: "more", watch });
  render([line({ shown: { type: "more", page: 2 } })]);
  doc.show(root.all("p")[0]!);
  render([line({})]);
  doc.deliver();
  assert.equal(actions.length, 1);
  render([line({ shown: { type: "more", page: 2 } })]);
  doc.deliver();
  assert.deepEqual(actions.slice(1), [{ type: "more", page: 2 }]);
});

Deno.test("swapping resized for shown on a node moves it between observers", () => {
  const { doc, root, actions, render } = setup();
  const p = (watch: Watch<Action>) => h("p", { key: "x", watch });
  render([p({ resized: () => ({ type: "fits", columns: 1 }) })]);
  const [node] = root.all("p");
  render([p({ shown: { type: "more", page: 2 } })]);
  assert.deepEqual(doc.resizer?.nodes, []);
  assert.deepEqual(doc.intersector?.nodes, [node]);
  doc.resize(node!, { width: 100, height: 10 });
  doc.show(node!);
  assert.deepEqual(actions, [{ type: "more", page: 2 }]);
});

Deno.test("an element removed, or whose watch is dropped, is not observed", () => {
  const { doc, root, actions, render } = setup();
  render([list(1)]);
  const [ul] = root.all("ul");
  const [more] = root.all("p");
  assert.deepEqual(doc.resizer?.nodes, [ul]);
  render([list(1, false)]);
  assert.deepEqual(doc.resizer?.nodes, []);
  doc.resize(ul!, { width: 300, height: 40 });
  render([h("div", { class: "list" })]);
  assert.deepEqual(doc.intersector?.nodes, []);
  doc.show(more!);
  assert.deepEqual(actions, []);
});

Deno.test("an entry for a node no longer drawn gives nothing", () => {
  const { doc, root, actions, render } = setup();
  render([list(1)]);
  const [old] = root.all("p");
  render([list(2)]);
  doc.intersector!.seen([{ target: old!, isIntersecting: true }]);
  assert.deepEqual(actions, []);
});

Deno.test("in one batch, an action that draws a node away drops its entry", () => {
  const { doc, root, actions, render } = setup((action) => {
    if (action.type === "row" && action.id === 1) render([row(1)]);
  });
  render([row(1), row(2)]);
  const [one, two] = root.all("li");
  const contentRect = { width: 10, height: 24 };
  doc.resizer!.seen([
    { target: one!, contentRect },
    { target: two!, contentRect },
  ]);
  assert.deepEqual(actions, [{ type: "row", id: 1, height: 24 }]);
});

Deno.test("one observer of each kind, made on first use; drawn empty, none observe", () => {
  const { doc, render } = setup();
  const made: string[] = [];
  const { resize, intersect } = doc.observers;
  doc.observers.resize = (seen) => (made.push("resize"), resize(seen));
  doc.observers.intersect = (seen) => (made.push("intersect"), intersect(seen));
  render([h("p", {}, "nothing watched")]);
  assert.deepEqual(made, []);
  render([list(1), list(2), h("section", {}, list(3))]);
  assert.deepEqual(made.toSorted(), ["intersect", "resize"]);
  assert.equal(doc.resizer?.nodes.length, 3);
  assert.equal(doc.intersector?.nodes.length, 3);
  render([]);
  assert.deepEqual(doc.resizer?.nodes, []);
  assert.deepEqual(doc.intersector?.nodes, []);
});
