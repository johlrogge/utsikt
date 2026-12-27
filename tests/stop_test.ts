import assert from "node:assert/strict";
import { type Dispatch, start, type Started } from "../src/app.ts";
import { type Frames, frames } from "../src/frame.ts";
import { renderer } from "../src/reconcile.ts";
import { type View, viewsOf } from "../src/view.ts";
import { FakeDocument } from "./dom.ts";

type Action =
  | { type: "seen"; top: number }
  | { type: "scrolled"; by: number }
  | { type: "closed" }
  | { type: "later" }
  | { type: "stopping" };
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

interface Wiring {
  readonly view?: () => View<Action>[];
  /** Runs an effect; `stop` is the app's own. */
  readonly run?: (
    effect: string,
    dispatch: Dispatch<Action>,
    stop: () => void,
  ) => void;
  readonly doc?: FakeDocument;
  readonly queue?: Frames;
  readonly report?: (error: unknown) => void;
  /** Throws from the draw of the empty screen. */
  readonly brokenEmpty?: boolean;
}

/** The real wiring, with an effect that keeps the dispatch it is given. */
function started(wiring: Wiring = {}) {
  const doc = wiring.doc ?? new FakeDocument();
  const nav = doc.createElement("nav");
  nav.setAttribute("id", "nav");
  const root = doc.createElement("main");
  const queue = wiring.queue ?? frames(doc.frame.bind(doc));
  let updates = 0;
  let draws = 0;
  const kept: Dispatch<Action>[] = [];
  const effects: string[] = [];
  const app: Started<Action> = start({
    init: { state: 0, effects: ["keep"] },
    update: (state: number, action: Action) => (updates++, {
      state: state + 1,
      effects: action.type === "stopping" ? ["stop", "after"] : [],
    }),
    view: wiring.view ?? page,
  }, {
    mount: (dispatch) => {
      const draw = renderer(root, doc, dispatch, {
        frames: queue,
        outside: ["nav"],
      });
      return (views) => {
        draws++;
        if (wiring.brokenEmpty && views.length === 0) throw new Error("empty");
        draw(views);
      };
    },
    run: (effect, dispatch) => {
      effects.push(effect);
      if (effect === "keep") kept.push(dispatch);
      wiring.run?.(effect, dispatch, () => app.stop());
    },
    schedule: queue.draw,
    empty: [],
    report: wiring.report ?? console.error,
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
    effects,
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

Deno.test("stop from an effect: the step's later effects run, and their actions do nothing", () => {
  const { doc, root, dispatch, effects, updates, draws, held } = started({
    run: (effect, dispatch, stop) => {
      if (effect === "stop") stop();
      if (effect === "after") dispatch({ type: "later" });
    },
  });
  doc.tick();
  dispatch({ type: "stopping" });
  assert.deepEqual(effects, ["keep", "stop", "after"]);
  assert.equal(updates(), 1, "only the action that stopped it");
  assert.equal(root.children.length, 0);
  doc.tick();
  assert.equal(draws(), 2);
  assert.deepEqual(held(), nothing);
});

Deno.test("an empty draw that throws is reported, and the app stays stopped", () => {
  const reported: unknown[] = [];
  const { doc, stop, dispatch, updates, draws } = started({
    brokenEmpty: true,
    report: (error) => reported.push((error as Error).message),
  });
  doc.tick();
  stop();
  assert.deepEqual(reported, ["empty"]);
  dispatch({ type: "later" });
  stop();
  doc.tick();
  assert.equal(updates(), 0);
  assert.equal(draws(), 2);
  assert.deepEqual(reported, ["empty"]);
});

Deno.test("the focus inside a stopped root goes to the body", () => {
  const { doc, root, stop } = started();
  doc.tick();
  assert.equal(doc.activeElement, root.all("button")[0], "the modal's button");
  stop();
  assert.equal(doc.activeElement, null);
});

Deno.test("a stopped root on a shared queue measures no more on a sibling's draw", () => {
  const doc = new FakeDocument();
  doc.viewport.innerHeight = 500;
  const queue = frames(doc.frame.bind(doc));
  const watcher = () => [
    h("div", { watch: { viewport: ({ top }) => ({ type: "seen", top }) } }),
  ];
  const { stop } = started({ doc, queue, view: watcher });
  const sibling = renderer<Action>(doc.createElement("aside"), doc, () => {}, {
    frames: queue,
  });
  const rows = (n: number) =>
    Array.from({ length: n }, (_, i) => h("p", { key: String(i) }, "row"));
  sibling(rows(1));
  doc.tick();
  doc.tick();
  assert.deepEqual(doc.frames, []);
  sibling(rows(2));
  assert.equal(doc.frames.length, 1, "the watcher measures after the sibling");
  doc.tick();
  stop();
  sibling(rows(3));
  assert.deepEqual(doc.frames, [], "stopped, it measures no more");
});
