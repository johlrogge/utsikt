import assert from "node:assert/strict";
import { start } from "../src/app.ts";
import { frames } from "../src/frame.ts";
import { renderer } from "../src/reconcile.ts";
import { type View, viewsOf } from "../src/view.ts";
import { FakeDocument } from "./dom.ts";

type Action = { type: "picked"; profile: string };
const h = viewsOf<Action>();

const picked = (e: { currentTarget: { value: string } }): Action => ({
  type: "picked",
  profile: e.currentTarget.value,
});

const picker = (
  profiles: readonly string[],
  chosen: string,
): View<Action> =>
  h(
    "select",
    { name: "profile", on: { change: picked } },
    profiles.map((profile) =>
      h("option", {
        key: profile,
        value: profile,
        selected: profile === chosen ? "selected" : "unselected",
      }, profile)
    ),
  );

function drawn(views: View<Action>[]) {
  const doc = new FakeDocument();
  const root = doc.createElement("main");
  const render = renderer<Action>(root, doc, () => {});
  render(views);
  return { root, render, select: root.all("select")[0]! };
}

Deno.test("a select's choice is the option marked selected, across draws", () => {
  const { render, select } = drawn([picker(["a", "b", "c"], "b")]);
  assert.equal(select.value, "b");
  select.choose("c");
  render([picker(["a", "b", "c"], "a")]);
  assert.equal(select.value, "a", "the state's choice, not the user's");
  render([picker(["a", "b", "c", "d"], "d")]);
  assert.equal(select.value, "d", "an option added and chosen");
  render([picker(["c", "a", "d"], "d")]);
  assert.equal(select.value, "d", "the options reordered, one removed");
  render([picker(["c", "a"], "a")]);
  assert.equal(select.value, "a", "the chosen option removed");
  assert.deepEqual(
    select.all("option").map((option) => option.getAttribute("selected")),
    [null, "selected"],
  );
});

Deno.test("a select with no option marked chooses the first, as a browser does", () => {
  const { render, select } = drawn([picker(["a", "b"], "none")]);
  assert.equal(select.value, "a");
  select.choose("b");
  render([picker(["b", "a"], "none")]);
  assert.equal(select.value, "b");
  render([picker(["a", "b"], "none")]);
  assert.equal(select.value, "a");
});

Deno.test("a select's change gives the chosen option's value", () => {
  const actions: Action[] = [];
  const doc = new FakeDocument();
  const root = doc.createElement("main");
  renderer<Action>(root, doc, (action) => actions.push(action))([
    picker(["a", "b"], "a"),
  ]);
  root.all("select")[0]!.choose("b");
  assert.deepEqual(actions, [{ type: "picked", profile: "b" }]);
});

Deno.test("a choice the state refuses is set back by the draw of the same screen", () => {
  // Profile "b" is not for choosing.
  const doc = new FakeDocument();
  const root = doc.createElement("main");
  const queue = frames(doc.frame.bind(doc));
  let draws = 0;
  start({
    init: { state: "a", effects: [] },
    update: (state: string, action: Action) => ({
      state: action.profile === "b" ? state : action.profile,
      effects: [],
    }),
    view: (state) => [picker(["a", "b", "c"], state)],
  }, {
    mount: (dispatch) => {
      const draw = renderer(root, doc, dispatch, { frames: queue });
      return (views) => void (draws++, draw(views));
    },
    run: () => {},
    schedule: queue.draw,
    empty: [],
  });
  doc.tick();
  const [select] = root.all("select");
  select!.choose("b");
  doc.tick();
  assert.equal(draws, 2);
  assert.equal(select!.value, "a");
  select!.choose("c");
  doc.tick();
  assert.equal(select!.value, "c");
});

Deno.test("an accepted choice is not written over", () => {
  const { render, select } = drawn([picker(["a", "b"], "a")]);
  select.choose("b");
  const writes = select.valueWrites;
  render([picker(["a", "b"], "b")]);
  assert.equal(select.value, "b");
  assert.equal(select.valueWrites, writes);
});

Deno.test("a select draws its name and disabled", () => {
  const { render, select } = drawn([
    h(
      "select",
      { name: "level", disabled: "disabled" },
      h("option", {
        value: "1",
      }, "One"),
    ),
  ]);
  assert.equal(select.getAttribute("name"), "level");
  assert.equal(select.getAttribute("disabled"), "disabled");
  render([h("select", { disabled: "enabled" })]);
  assert.equal(select.getAttribute("name"), null);
  assert.equal(select.getAttribute("disabled"), null);
  assert.equal(select.value, "", "a select with no options has no value");
});
