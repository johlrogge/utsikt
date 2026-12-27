import assert from "node:assert/strict";
import { renderer } from "../src/reconcile.ts";
import { viewsOf } from "../src/view.ts";
import { FakeDocument } from "./dom.ts";

type Action = { type: "played" } | { type: "opened" };
const h = viewsOf<Action>();

function setup() {
  const doc = new FakeDocument();
  const root = doc.createElement("main");
  const actions: Action[] = [];
  const render = renderer<Action>(root, doc, (action) => actions.push(action));
  return { root, actions, render };
}

// The card of README.md: a link to the album, with a play button inside it.
const card = (
  button: { clicks?: "own"; play: Action | null },
) =>
  h("a", { href: "/albums/1" }, [
    h("button", {
      type: "button",
      clicks: button.clicks,
      on: { click: () => button.play },
    }, "Play"),
  ]);

Deno.test("with clicks: own, a click that gives an action stops its default", () => {
  const { root, actions, render } = setup();
  render([card({ clicks: "own", play: { type: "played" } })]);
  const click = root.all("button")[0]!.click();
  assert.equal(click.defaultPrevented, true, "the link does not follow");
  assert.equal(click.propagationStopped, false, "the click still bubbles");
  assert.deepEqual(actions, [{ type: "played" }]);
});

Deno.test("with clicks: own, a click that gives null keeps its default", () => {
  const { root, actions, render } = setup();
  render([card({ clicks: "own", play: null })]);
  assert.equal(root.all("button")[0]!.click().defaultPrevented, false);
  assert.deepEqual(actions, []);
});

Deno.test("without clicks, a click that gives an action keeps its default", () => {
  const { root, actions, render } = setup();
  render([card({ play: { type: "played" } })]);
  assert.equal(root.all("button")[0]!.click().defaultPrevented, false);
  assert.deepEqual(actions, [{ type: "played" }]);
});

Deno.test("clicks: own follows the latest view", () => {
  const { root, render } = setup();
  render([card({ clicks: "own", play: { type: "played" } })]);
  assert.equal(root.all("button")[0]!.click().defaultPrevented, true);
  render([card({ play: { type: "played" } })]);
  assert.equal(root.all("button")[0]!.click().defaultPrevented, false);
});

Deno.test("an owned click still reaches an enclosing click action", () => {
  const { root, actions, render } = setup();
  render([
    h("div", { on: { click: { type: "opened" } } }, [
      card({ clicks: "own", play: { type: "played" } }),
    ]),
  ]);
  assert.equal(root.all("button")[0]!.click().defaultPrevented, true);
  assert.deepEqual(actions, [{ type: "played" }, { type: "opened" }]);
});

Deno.test("a button behind a modal neither acts nor stops the click", () => {
  const { root, actions, render } = setup();
  render([
    card({ clicks: "own", play: { type: "played" } }),
    h("div", { overlay: { kind: "modal", close: { type: "opened" } } }),
  ]);
  assert.equal(root.all("button")[0]!.click().defaultPrevented, false);
  assert.deepEqual(actions, []);
});

// Checked by `deno check`: each line stops compiling if the types get looser.
export function clicksPerTag(): void {
  // @ts-expect-error a link gives no click
  h("a", { href: "/", clicks: "own" });
  // @ts-expect-error a text field gives no click
  h("textarea", { name: "note", value: "", clicks: "own" });
  // @ts-expect-error an element owns its clicks or not
  h("button", { type: "button", clicks: "all" });
}
