import assert from "node:assert/strict";
import { type App, start } from "../src/app.ts";
import { frames } from "../src/frame.ts";
import { renderer } from "../src/reconcile.ts";
import { memo, type View, viewsOf } from "../src/view.ts";
import { FakeDocument } from "./dom.ts";

type Action = { type: "typed"; text: string } | { type: "seen" };
const h = viewsOf<Action>();

const typed = (e: { currentTarget: { value: string } }): Action => ({
  type: "typed",
  text: e.currentTarget.value,
});

const field = (value: string): View<Action> =>
  h("input", { name: "name", value, on: { input: typed } });

// A name of at most three letters: a longer one is refused.
const app = (
  view: (name: string) => View<Action>[],
): App<string, Action, never, View<Action>[]> => ({
  init: { state: "abc", effects: [] },
  update: (s, a) => ({
    state: a.type === "typed" && a.text.length <= 3 ? a.text : s,
    effects: [],
  }),
  view,
});

// The real wiring, or, with `own`, the app on a frame of its own beside the renderer's.
function started(view: (name: string) => View<Action>[], own = false) {
  const doc = new FakeDocument();
  const root = doc.createElement("main");
  const queue = frames(doc.frame.bind(doc));
  let draws = 0;
  start(app(view), {
    mount: (dispatch) => {
      const draw = renderer(root, doc, dispatch, own ? {} : { frames: queue });
      return (views) => void (draws++, draw(views));
    },
    run: () => {},
    schedule: own ? (draw) => doc.frame(draw) : queue.draw,
    empty: [],
  });
  doc.tick();
  return { doc, root, draws: () => draws };
}

Deno.test("an input whose handler gives null is left alone, as in a composition", () => {
  const doc = new FakeDocument();
  const root = doc.createElement("main");
  const render = renderer<Action>(root, doc, () => {});
  const views = [
    h("input", { name: "n", value: "a", on: { input: () => null } }),
  ];
  render(views);
  const [input] = root.all("input");
  const writes = input!.valueWrites;
  input!.type("aあ");
  render(views);
  doc.tick();
  assert.equal(input!.value, "aあ");
  assert.equal(input!.valueWrites, writes);
});

Deno.test("a refused keystroke is undone by the draw of the same views", () => {
  const { doc, root, draws } = started((name) => [field(name)]);
  const [input] = root.all("input");
  input!.type("abcd");
  assert.equal(input!.value, "abcd");
  doc.tick();
  assert.equal(input!.value, "abc");
  assert.equal(draws(), 2);
  assert.deepEqual(
    doc.frames,
    [],
    "a draw that writes only the field measures nothing",
  );
});

Deno.test("an accepted keystroke is not written over, on any schedule", () => {
  // The watcher keeps a renderer frame pending ahead of the app's draw.
  const watched = h("ul", { watch: { viewport: () => ({ type: "seen" }) } });
  for (const own of [false, true]) {
    const { doc, root } = started((name) => [field(name), watched], own);
    const [input] = root.all("input");
    const writes = input!.valueWrites;
    assert.notDeepEqual(doc.frames, []);
    input!.type("ab");
    doc.tick();
    doc.tick();
    assert.equal(input!.value, "ab");
    assert.equal(
      input!.valueWrites,
      writes,
      "the user's text is left as it is",
    );
  }
});

Deno.test("a refused and then an accepted keystroke in one frame keep the last", () => {
  const { doc, root } = started((name) => [field(name)]);
  const [input] = root.all("input");
  const writes = input!.valueWrites;
  input!.type("abcd");
  input!.type("abx");
  doc.tick();
  assert.equal(input!.value, "abx");
  assert.equal(input!.valueWrites, writes);
});

Deno.test("a refused keystroke in a row that memo skips is undone too", () => {
  const row = (name: string) => h("li", {}, field(name));
  const { doc, root } = started((name) => [
    h("p", {}, name),
    h("ul", {}, memo("li", 1, row, "abc")),
  ]);
  const [input] = root.all("input");
  input!.type("xyz");
  doc.tick();
  assert.equal(root.all("p")[0]!.text, "xyz", "drawn, with the row skipped");
  assert.equal(input!.value, "abc");
});

Deno.test("a field that commits on change keeps its text until a draw writes it", () => {
  const doc = new FakeDocument();
  const root = doc.createElement("main");
  const render = renderer<Action>(root, doc, () => {});
  const page = (note: string) => [
    h("input", { name: "n", value: "a", on: { change: typed } }),
    h("p", {}, note),
  ];
  const views = page("1");
  render(views);
  const [input] = root.all("input");
  input!.type("ax");
  render(views);
  assert.equal(input!.value, "ax", "the same views write nothing");
  render(page("2"));
  assert.equal(
    input!.value,
    "a",
    "a new draw writes the state, as every draw does",
  );
});

Deno.test("an accepted keystroke, then one its handler ignores, keep the accepted", () => {
  // A trailing "~" stands for a composition that the handler waits out.
  const composing = (value: string): View<Action> =>
    h("input", {
      name: "name",
      value,
      on: {
        input: (e) => e.currentTarget.value.endsWith("~") ? null : typed(e),
      },
    });
  const { doc, root } = started((name) => [composing(name)]);
  const [input] = root.all("input");
  input!.type("ab");
  input!.type("ab~");
  doc.tick();
  assert.equal(input!.value, "ab");
});

Deno.test("a refused change is written back by the draw of the same screen", () => {
  const { doc, root, draws } = started((name) => [
    h("input", { name: "name", value: name, on: { change: typed } }),
  ]);
  const [input] = root.all("input");
  input!.type("abcd");
  input!.fire("change");
  doc.tick();
  assert.equal(draws(), 2);
  assert.equal(input!.value, "abc");
});

Deno.test("a details that its toggle may not open is closed again", () => {
  const doc = new FakeDocument();
  const root = doc.createElement("main");
  const render = renderer<Action>(root, doc, () => render(views));
  const views = [
    h("details", { open: "closed", on: { toggle: { type: "seen" } } }, "x"),
  ];
  render(views);
  const [details] = root.all("details");
  details!.setAttribute("open", "");
  details!.fire("toggle");
  assert.equal(details!.getAttribute("open"), null);
});
