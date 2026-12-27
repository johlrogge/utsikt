import assert from "node:assert/strict";
import { type App, start } from "../src/app.ts";
import { frames } from "../src/frame.ts";
import { renderer } from "../src/reconcile.ts";
import { type Tagged, type View, type Viewport, viewsOf } from "../src/view.ts";
import { windowed } from "../src/windowed.ts";
import { FakeDocument } from "./dom.ts";

type Action = { type: "seen"; id: string } & Viewport;
const h = viewsOf<Action>();

function setup() {
  const doc = new FakeDocument();
  const root = doc.createElement("main");
  const actions: Action[] = [];
  const render = renderer<Action>(root, doc, (action) => actions.push(action));
  return { doc, root, actions, render };
}

const watched = (id: string) =>
  h("ul", {
    key: id,
    watch: { viewport: (seen) => ({ type: "seen", id, ...seen }) },
  });

Deno.test("viewport tells where the window is in the frame after it starts", () => {
  const { doc, root, actions, render } = setup();
  doc.viewport.innerHeight = 600;
  render([watched("a")]);
  root.all("ul")[0]!.rect.y = 200;
  assert.deepEqual(actions, []);
  doc.tick();
  assert.deepEqual(actions, [{
    type: "seen",
    id: "a",
    top: -200,
    height: 600,
  }]);
  doc.tick();
  assert.equal(actions.length, 1);
});

Deno.test("viewport gives one action per frame for several scrolls", () => {
  const { doc, root, actions, render } = setup();
  doc.viewport.innerHeight = 600;
  render([watched("a"), watched("b")]);
  doc.tick();
  root.all("ul")[1]!.rect.y = 1000;
  actions.length = 0;
  doc.viewport.scroll(100);
  doc.viewport.scroll(300);
  doc.viewport.scroll(700);
  assert.deepEqual(actions, []);
  doc.tick();
  assert.deepEqual(actions, [
    { type: "seen", id: "a", top: 700, height: 600 },
    { type: "seen", id: "b", top: -300, height: 600 },
  ]);
});

Deno.test("viewport tells the window's new height after a resize", () => {
  const { doc, actions, render } = setup();
  doc.viewport.innerHeight = 600;
  render([watched("a")]);
  doc.tick();
  doc.viewport.resize(400);
  doc.viewport.scroll(50);
  doc.tick();
  assert.deepEqual(actions.at(-1), {
    type: "seen",
    id: "a",
    top: 50,
    height: 400,
  });
  assert.equal(actions.length, 2);
});

Deno.test("the window is heard, passively, only while an element watches", () => {
  const { doc, render } = setup();
  const heard = () =>
    doc.viewport.listeners.map(({ type, passive }) => ({ type, passive }));
  render([h("ul", {})]);
  assert.deepEqual(heard(), []);
  render([watched("a"), watched("b")]);
  assert.deepEqual(heard(), [
    { type: "scroll", passive: true },
    { type: "resize", passive: true },
  ]);
  render([watched("a")]);
  assert.equal(heard().length, 2);
  render([h("ul", { key: "a" })]);
  assert.deepEqual(heard(), []);
  render([watched("a")]);
  assert.equal(heard().length, 2);
  render([]);
  assert.deepEqual(heard(), []);
});

Deno.test("an element that drops viewport, or is removed, gives no more", () => {
  const { doc, actions, render } = setup();
  render([watched("a"), watched("b")]);
  doc.tick();
  actions.length = 0;
  // Changed before the frame that a scroll asked for: neither tells in it.
  doc.viewport.scroll(10);
  render([h("ul", { key: "a" }), h("p", {}), watched("c")]);
  doc.tick();
  assert.deepEqual(actions.map((a) => a.id), ["c"]);
  doc.viewport.scroll(20);
  doc.tick();
  assert.deepEqual(actions.map((a) => a.id), ["c", "c"]);
});

Deno.test("an element that puts viewport back, or a new node, starts anew", () => {
  const { doc, actions, render } = setup();
  render([watched("a")]);
  doc.tick();
  render([watched("a")]);
  doc.tick();
  assert.equal(actions.length, 1, "a kept watcher is not told again");
  render([h("ul", { key: "a" })]);
  render([watched("a"), watched("b")]);
  doc.tick();
  assert.deepEqual(actions.map((a) => a.id), ["a", "a", "b"]);
  render([watched("b")]);
  render([watched("a"), watched("b")]);
  doc.tick();
  assert.deepEqual(actions.map((a) => a.id), ["a", "a", "b", "a"]);
});

Deno.test("viewport tells a new top in the frame after a draw moves the element", () => {
  const { doc, root, actions, render } = setup();
  doc.viewport.innerHeight = 600;
  const draw = (above: number) => {
    // A draw that moves the list writes something above it, here the header.
    render([h("header", {}, `${above}`), watched("a")]);
    root.all("ul")[0]!.rect.y = above;
  };
  draw(100);
  doc.tick();
  actions.length = 0;
  draw(250);
  assert.deepEqual(actions, []);
  doc.tick();
  assert.deepEqual(actions, [{
    type: "seen",
    id: "a",
    top: -250,
    height: 600,
  }]);
  draw(250);
  doc.tick();
  assert.equal(actions.length, 1, "a draw that doesn't move it tells nothing");
});

Deno.test("viewport's action that draws again gives no frame loop", () => {
  const doc = new FakeDocument();
  const root = doc.createElement("main");
  doc.viewport.innerHeight = 600;
  const actions: Action[] = [];
  const page = () => [watched("a")];
  const draw = renderer<Action>(root, doc, (action) => {
    actions.push(action);
    draw(page());
  });
  draw(page());
  root.all("ul")[0]!.rect.y = 200;
  for (let i = 0; i < 5; i++) doc.tick();
  assert.equal(actions.length, 1);
  assert.deepEqual(doc.frames, []);
});

Deno.test("viewport tells nothing for a scroll that doesn't move the element", () => {
  const { doc, root, actions, render } = setup();
  doc.viewport.innerHeight = 600;
  render([watched("a")]);
  root.all("ul")[0]!.rect.y = 100;
  doc.tick();
  doc.viewport.scroll(100);
  doc.viewport.scroll(0);
  doc.tick();
  assert.equal(actions.length, 1);
  doc.viewport.resize(600);
  doc.tick();
  assert.equal(actions.length, 1, "nor a resize to the same height");
  doc.viewport.resize(500);
  doc.tick();
  assert.deepEqual(actions.at(-1), {
    type: "seen",
    id: "a",
    top: -100,
    height: 500,
  });
});

Deno.test("an action that draws away a later watcher in the frame leaves it untold", () => {
  const doc = new FakeDocument();
  const root = doc.createElement("main");
  const actions: Action[] = [];
  const draw = renderer<Action>(root, doc, (action) => {
    actions.push(action);
    draw([watched("a")]);
  });
  draw([watched("a"), watched("b")]);
  doc.tick();
  doc.tick();
  assert.deepEqual(actions.map((a) => a.id), ["a"]);
});

Deno.test("a watcher that an action's draw adds is told in the same frame", () => {
  const doc = new FakeDocument();
  const root = doc.createElement("main");
  const actions: Action[] = [];
  const draw = renderer<Action>(root, doc, (action) => {
    actions.push(action);
    draw([watched("a"), watched("b")]);
  });
  draw([watched("a")]);
  doc.tick();
  assert.deepEqual(actions.map((a) => a.id), ["a", "b"]);
  doc.tick();
  assert.equal(actions.length, 2);
  assert.deepEqual(doc.frames, []);
});

// A list of 1,000 rows of 50px, 300px below the top of a page that scrolls.
type State = { top: number; height: number };
type Seen = { type: "seen" } & Viewport;
const rows = Array.from({ length: 1000 }, (_, i) => i);
const g = viewsOf<Seen>();
const page = (s: State): View<Seen>[] => [
  g("header", {}, "Up next"),
  g(
    "ul",
    { watch: { viewport: (seen) => ({ type: "seen", ...seen }) } },
    windowed(
      rows,
      { top: s.top, height: s.height, row: 50, overscan: 0, keep: [] },
      (r) => g("li", { key: r }, String(r)),
      (_height, before) => g("li", { key: `gap ${before}`, class: "gap" }),
    ),
  ),
];

Deno.test("a windowed list in a page that scrolls draws the rows in the window", () => {
  const doc = new FakeDocument();
  const root = doc.createElement("main");
  let state: State = { top: 0, height: 0 };
  const draw = renderer<Seen>(root, doc, ({ top, height }) => {
    state = { top, height };
    draw(page(state));
  });
  doc.viewport.innerHeight = 500;
  draw(page(state));
  root.all("ul")[0]!.rect.y = 300;
  const drawn = () =>
    root.all("li").filter((li) => !li.attributes.has("class")).map((li) =>
      Number(li.text)
    );
  doc.tick();
  assert.deepEqual(state, { top: -300, height: 500 });
  assert.deepEqual(drawn(), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  doc.viewport.scroll(300 + 50 * 100);
  doc.tick();
  assert.deepEqual(drawn(), [100, 101, 102, 103, 104, 105, 106, 107, 108, 109]);
  doc.viewport.resize(200);
  doc.tick();
  assert.deepEqual(drawn(), [100, 101, 102, 103]);
});

// The real wiring: the app's schedule and the renderer share one frame queue.
function started<S, A extends Tagged>(app: App<S, A, never, View<A>[]>) {
  const doc = new FakeDocument();
  const root = doc.createElement("main");
  doc.viewport.innerHeight = 500;
  const queue = frames(doc.frame.bind(doc));
  let draws = 0;
  const { dispatch } = start(app, {
    mount: (dispatch) => {
      const draw = renderer(root, doc, dispatch, { frames: queue });
      return (views) => {
        draws++;
        draw(views);
      };
    },
    run: () => {},
    schedule: queue.draw,
    empty: [],
  });
  return { doc, root, dispatch, draws: () => draws };
}

Deno.test("a scroll's viewport action is drawn in the frame that measured it", () => {
  const { doc, root, draws } = started<State, Seen>({
    init: { state: { top: 0, height: 0 }, effects: [] },
    update: (_s, { top, height }) => ({ state: { top, height }, effects: [] }),
    view: page,
  });
  const drawn = () =>
    root.all("li").filter((li) => !li.attributes.has("class")).map((li) =>
      Number(li.text)
    );
  doc.tick();
  assert.equal(draws(), 1);
  root.all("ul")[0]!.rect.y = 300;
  doc.tick();
  assert.equal(draws(), 2);
  assert.deepEqual(drawn(), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  doc.viewport.scroll(300 + 50 * 100);
  doc.tick();
  assert.equal(draws(), 3);
  assert.deepEqual(drawn(), [100, 101, 102, 103, 104, 105, 106, 107, 108, 109]);
  // The draw asks for a measure in the next frame, which finds no change.
  assert.equal(doc.frames.length, 1);
  doc.tick();
  assert.equal(draws(), 3);
  assert.deepEqual(doc.frames, []);
});

Deno.test("many viewport actions in a frame give one draw; an event's waits", () => {
  const { doc, dispatch, draws } = started<number, Action>({
    init: { state: 0, effects: [] },
    update: (seen) => ({ state: seen + 1, effects: [] }),
    view: (seen) => [watched("a"), watched("b"), h("p", {}, String(seen))],
  });
  doc.tick();
  doc.tick();
  assert.equal(draws(), 2, "one draw for both watchers' actions");
  dispatch({ type: "seen", id: "c", top: 0, height: 0 });
  assert.equal(draws(), 2, "an action from outside a frame waits for the next");
  doc.tick();
  assert.equal(draws(), 3);
});

Deno.test("autoscroll in the real wiring takes one step per frame, drawn in it", () => {
  type Scrolled = { type: "scrolled"; by: number };
  const s = viewsOf<Scrolled>();
  const { doc, root, draws } = started<number, Scrolled>({
    init: { state: 0, effects: [] },
    update: (total, { by }) => ({ state: total + by, effects: [] }),
    view: (total) => [
      s("ul", {
        autoscroll: { edge: 40, scrolled: (by) => ({ type: "scrolled", by }) },
      }),
      s("p", {}, String(total)),
    ],
  });
  doc.tick();
  const ul = root.all("ul")[0]!;
  ul.rect = { x: 0, y: 100, width: 300, height: 200 };
  ul.scrollHeight = 1000;
  ul.clientHeight = 200;
  doc.dispatch(null, "pointermove", { clientY: 290 });
  for (const step of [1, 2, 3]) {
    doc.tick();
    assert.equal(ul.scrollTop, 15 * step);
    assert.equal(root.all("p")[0]!.text, String(15 * step));
    assert.equal(draws(), 1 + step);
    assert.equal(doc.frames.length, 1);
  }
});

// Deno has no window, so a document without a viewport has none to watch.
Deno.test("an element that watches with no window and no viewport throws", () => {
  const { doc, render } = setup();
  Object.defineProperty(doc, "viewport", { value: undefined });
  render([h("ul", {})]);
  assert.throws(
    () => render([watched("a")]),
    /watch\.viewport: no window, and the document gives no viewport/,
  );
});

Deno.test("a shift each frame, with an update that keeps the state, gives one action", () => {
  let updates = 0;
  const { doc, root, draws } = started<number, Action>({
    init: { state: 0, effects: [] },
    update: (s) => (updates++, { state: s, effects: [] }),
    view: () => [watched("a")],
  });
  doc.tick();
  assert.equal(draws(), 1);
  doc.tick();
  assert.equal(updates, 1);
  // A CSS transition above the list moves it a little every frame, with no scroll.
  for (let y = 1; y <= 5; y++) {
    root.all("ul")[0]!.rect.y = y / 10;
    doc.tick();
  }
  assert.equal(updates, 1);
  assert.equal(draws(), 2, "the same screen, once");
  assert.deepEqual(doc.frames, [], "which writes nothing and measures nothing");
});

Deno.test("a draw measures the viewport only when it changed something", () => {
  const { doc, root, actions, render } = setup();
  const page = (text: string) => [h("p", {}, text), watched("a")];
  render(page("a"));
  doc.tick();
  assert.equal(actions.length, 1);
  render(page("a"));
  assert.deepEqual(
    doc.frames,
    [],
    "a draw that writes nothing asks for nothing",
  );
  render(page("b"));
  root.all("ul")[0]!.rect.y = 20;
  assert.equal(doc.frames.length, 1);
  doc.tick();
  assert.deepEqual(actions.at(-1), {
    type: "seen",
    id: "a",
    top: -20,
    height: 0,
  });
});

Deno.test("a draw that only scrolls a focused field into view measures", () => {
  const { doc, render } = setup();
  const page = (when: number) => [
    h("input", { name: "n", value: "", focus: { when } }),
    watched("a"),
  ];
  render(page(1));
  doc.tick();
  render(page(1));
  assert.deepEqual(doc.frames, []);
  render(page(2));
  assert.equal(doc.frames.length, 1);
});
