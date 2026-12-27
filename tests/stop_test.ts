import assert from "node:assert/strict";
import { type Dispatch, start } from "../src/app.ts";
import { frames } from "../src/frame.ts";
import { renderer } from "../src/reconcile.ts";
import { type View, viewsOf } from "../src/view.ts";
import { FakeDocument } from "./dom.ts";

type Action =
  | { type: "seen"; top: number }
  | { type: "scrolled"; by: number }
  | { type: "closed" }
  | { type: "later" };
const h = viewsOf<Action>();

// A page that watches the viewport, a size and a view, autoscrolls a list, and has a
// modal open that makes the nav inert.
const page = (): View<Action>[] => [
  h("div", {
    watch: {
      viewport: ({ top }) => ({ type: "seen", top }),
      resized: () => ({ type: "later" }),
      shown: { type: "later" },
    },
  }, "Page"),
  h("ul", {
    autoscroll: { edge: 40, scrolled: (by) => ({ type: "scrolled", by }) },
  }, h("li", {}, "Row")),
  h("div", {
    role: "dialog",
    "aria-modal": "true",
    overlay: { kind: "modal", close: { type: "closed" } },
  }, h("button", { type: "button" }, "OK")),
];

/** The real wiring, with an effect that keeps the dispatch it is given. */
function started() {
  const doc = new FakeDocument();
  const nav = doc.createElement("nav");
  nav.setAttribute("id", "nav");
  const root = doc.createElement("main");
  const queue = frames(doc.frame.bind(doc));
  let updates = 0;
  let draws = 0;
  const kept: Dispatch<Action>[] = [];
  const app = start({
    init: { state: 0, effects: ["keep"] },
    update: (state: number) => (updates++, { state: state + 1, effects: [] }),
    view: page,
  }, {
    mount: (dispatch) => {
      const draw = renderer(root, doc, dispatch, {
        frames: queue,
        outside: ["nav"],
      });
      return (views) => void (draws++, draw(views));
    },
    run: (_effect, dispatch) => void kept.push(dispatch),
    schedule: queue.draw,
    empty: [],
  });
  // What the renderer holds on to: listeners, observed nodes, frames and inert.
  const held = () => ({
    document: [...doc.listeners, ...doc.capturing].map((l) => l.type).sort(),
    viewport: doc.viewport.listeners.map((l) => l.type).sort(),
    observed: [doc.resizer, doc.intersector].map((o) => o?.nodes.length ?? 0),
    frames: doc.frames.length > 0,
    inert: nav.inert,
  });
  return {
    ...app,
    doc,
    root,
    kept,
    held,
    updates: () => updates,
    draws: () => draws,
  };
}

const nothing = {
  document: [],
  viewport: [],
  observed: [0, 0],
  frames: false,
  inert: false,
};

Deno.test("a stopped app leaves nothing listening, observed, queued or inert", () => {
  const { doc, root, stop, dispatch, held, draws } = started();
  doc.tick();
  assert.deepEqual(held(), {
    document: ["click", "keydown", "pointermove"],
    viewport: ["resize", "scroll"],
    observed: [1, 1],
    frames: true,
    inert: true,
  });
  dispatch({ type: "later" });
  stop();
  assert.equal(root.children.length, 0);
  assert.equal(draws(), 2, "the first draw, and the empty one, at once");
  assert.deepEqual({ ...held(), frames: false }, nothing);
  doc.tick();
  assert.deepEqual(held(), nothing, "the scheduled draw and the loop end");
  assert.equal(draws(), 2);
});

Deno.test("a stopped app's actions and effects' dispatches do nothing", () => {
  const { doc, root, stop, dispatch, kept, held, updates, draws } = started();
  doc.tick();
  stop();
  const before = updates();
  dispatch({ type: "later" });
  kept[0]!({ type: "later" });
  doc.tick();
  assert.equal(updates(), before);
  assert.equal(draws(), 2);
  assert.equal(root.children.length, 0);
  assert.deepEqual(held(), nothing);
});

Deno.test("stopping twice draws empty once", () => {
  const { doc, stop, draws, held } = started();
  doc.tick();
  stop();
  stop();
  doc.tick();
  assert.equal(draws(), 2);
  assert.deepEqual(held(), nothing);
});

Deno.test("an app stopped before its first frame draws only the empty screen", () => {
  const { doc, root, stop, draws, held } = started();
  stop();
  doc.tick();
  assert.equal(draws(), 1);
  assert.equal(root.children.length, 0);
  assert.deepEqual(held(), nothing);
});
