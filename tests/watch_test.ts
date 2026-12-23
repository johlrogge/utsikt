import assert from "node:assert/strict";
import { renderer } from "../src/reconcile.ts";
import { type View, viewsOf } from "../src/view.ts";
import { FakeDocument } from "./dom.ts";

type Action =
  | { type: "fits"; columns: number }
  | { type: "more"; page: number }
  | { type: "row"; id: number; height: number };
const h = viewsOf<Action>();

function setup() {
  const doc = new FakeDocument();
  const root = doc.createElement("main");
  const actions: Action[] = [];
  const render = renderer<Action>(root, doc, (action) => actions.push(action));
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

Deno.test("resized may ignore a size, and gives the latest view's action", () => {
  const { doc, root, actions, render } = setup();
  const row = (id: number) =>
    h("li", {
      key: "r",
      watch: {
        resized: ({ height }) =>
          height === 0 ? null : { type: "row", id, height },
      },
    });
  render([row(1)]);
  doc.resize(root.all("li")[0]!, { width: 10, height: 0 });
  render([row(2)]);
  doc.resize(root.all("li")[0]!, { width: 10, height: 24 });
  assert.deepEqual(actions, [{ type: "row", id: 2, height: 24 }]);
});

Deno.test("shown gives its action on coming into view, not on leaving", () => {
  const { doc, root, actions, render } = setup();
  render([list(1)]);
  const more = root.all("p")[0]!;
  doc.show(more);
  doc.hide(more);
  assert.deepEqual(actions, [{ type: "more", page: 2 }]);
  doc.show(more);
  assert.deepEqual(actions.slice(1), [{ type: "more", page: 2 }]);
});

Deno.test("a line that stays in view gives shown again only as a new node", () => {
  const { doc, root, actions, render } = setup();
  render([list(1)]);
  const first = root.all("p")[0]!;
  doc.show(first);
  render([list(1)]);
  doc.show(first);
  assert.deepEqual(actions, [{ type: "more", page: 2 }]);
  render([list(2)]);
  const second = root.all("p")[0]!;
  assert.notEqual(second, first);
  assert.deepEqual(doc.observed("intersect"), [second]);
  doc.show(second);
  assert.deepEqual(actions.slice(1), [{ type: "more", page: 3 }]);
});

Deno.test("an element removed, or whose watch is dropped, is not observed", () => {
  const { doc, root, actions, render } = setup();
  render([list(1)]);
  const [ul] = root.all("ul");
  const [more] = root.all("p");
  assert.deepEqual(doc.observed("resize"), [ul]);
  render([list(1, false)]);
  assert.deepEqual(doc.observed("resize"), []);
  doc.resize(ul!, { width: 300, height: 40 });
  render([h("div", { class: "list" })]);
  assert.deepEqual(doc.observed("intersect"), []);
  doc.show(more!);
  assert.deepEqual(actions, []);
});

Deno.test("one observer of each kind, made on first use; drawn empty, none observe", () => {
  const { doc, render } = setup();
  render([h("p", {}, "nothing watched")]);
  assert.equal(doc.resizers.length + doc.intersectors.length, 0);
  render([list(1), list(2), h("section", {}, list(3))]);
  assert.equal(doc.resizers.length, 1);
  assert.equal(doc.intersectors.length, 1);
  assert.equal(doc.observed("resize").length, 3);
  assert.equal(doc.observed("intersect").length, 3);
  render([]);
  assert.deepEqual(doc.observed("resize"), []);
  assert.deepEqual(doc.observed("intersect"), []);
});
