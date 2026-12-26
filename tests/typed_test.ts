import assert from "node:assert/strict";
import { type App, start } from "../src/app.ts";
import { frames } from "../src/frame.ts";
import { renderer } from "../src/reconcile.ts";
import { memo, type View, viewsOf } from "../src/view.ts";
import { FakeDocument } from "./dom.ts";

type Action = { type: "typed"; text: string };
const h = viewsOf<Action>();

const typed = (e: { currentTarget: { value: string } }): Action => ({
  type: "typed",
  text: e.currentTarget.value,
});

const field = (value: string): View<Action> =>
  h("input", { name: "name", value, on: { input: typed } });

// The real wiring, with a name of at most three letters: a longer one is refused.
function started(view: (name: string) => View<Action>[]) {
  const doc = new FakeDocument();
  const root = doc.createElement("main");
  const queue = frames(doc.frame.bind(doc));
  let draws = 0;
  const app: App<string, Action, never, View<Action>[]> = {
    init: { state: "abc", effects: [] },
    update: (s, { text }) => ({
      state: text.length > 3 ? s : text,
      effects: [],
    }),
    view,
  };
  start(app, {
    mount: (dispatch) => {
      const draw = renderer(root, doc, dispatch, { frames: queue });
      return (views) => void (draws++, draw(views));
    },
    run: () => {},
    schedule: queue.draw,
  });
  doc.tick();
  return { doc, root, draws: () => draws };
}

Deno.test("a field without a draw shows its view again in the next frame", () => {
  const doc = new FakeDocument();
  const root = doc.createElement("main");
  const render = renderer<Action>(root, doc, () => {});
  render([field("a"), h("textarea", { name: "note", value: "b" })]);
  const [input] = root.all("input");
  const [note] = root.all("textarea");
  input!.type("ax");
  note!.type("bx");
  assert.equal(input!.value, "ax");
  assert.equal(doc.frames.length, 1, "one frame for both");
  doc.tick();
  assert.equal(input!.value, "a");
  assert.equal(note!.value, "b", "a field without a handler too");
  assert.deepEqual(doc.frames, []);
});

Deno.test("a refused keystroke is undone in the next frame, with no draw", () => {
  const { doc, root, draws } = started((name) => [field(name)]);
  const [input] = root.all("input");
  input!.type("abcd");
  doc.tick();
  assert.equal(input!.value, "abc");
  assert.equal(draws(), 1);
});

Deno.test("an accepted keystroke is drawn, and not written over", () => {
  const { doc, root, draws } = started((name) => [field(name)]);
  const [input] = root.all("input");
  const writes = input!.valueWrites;
  input!.type("ab");
  doc.tick();
  assert.equal(input!.value, "ab");
  assert.equal(draws(), 2);
  assert.equal(input!.valueWrites, writes, "the user's text is left as it is");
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
