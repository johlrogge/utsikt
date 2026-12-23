import assert from "node:assert/strict";
import { renderer } from "../src/reconcile.ts";
import { viewsOf } from "../src/view.ts";
import { FakeDocument } from "./dom.ts";

type Action =
  | { type: "played" }
  | { type: "moved"; by: number }
  | { type: "closed" };
const h = viewsOf<Action>();

function setup() {
  const doc = new FakeDocument();
  const root = doc.createElement("main");
  const actions: Action[] = [];
  const render = renderer<Action>(root, doc, (action) => actions.push(action));
  return { doc, root, actions, render };
}

// A row that plays on Space and Enter, and moves up with Alt+Up unless it is first.
const keydown = (first: boolean) => (e: KeyboardEvent): Action | null =>
  e.key === " " || e.key === "Enter"
    ? { type: "played" }
    : e.altKey && e.key === "ArrowUp" && !first
    ? { type: "moved", by: -1 }
    : null;

Deno.test("with keys: own, a keydown that gives an action stops its default", () => {
  const { doc, root, actions, render } = setup();
  render([
    h("li", { tabindex: "0", keys: "own", on: { keydown: keydown(true) } }),
  ]);
  root.all("li")[0]!.focus();
  assert.equal(doc.press(" ").defaultPrevented, true, "Space does not scroll");
  assert.equal(doc.press("Enter").defaultPrevented, true);
  assert.equal(
    doc.press("ArrowUp", { altKey: true }).defaultPrevented,
    false,
    "null on the first row keeps the default",
  );
  assert.deepEqual(actions, [{ type: "played" }, { type: "played" }]);
});

Deno.test("keys: own follows the latest view", () => {
  const { doc, root, render } = setup();
  const on = { keydown: { type: "played" } } as const;
  render([h("div", { tabindex: "0", keys: "own", on })]);
  root.all("div")[0]!.focus();
  assert.equal(doc.press(" ").defaultPrevented, true);
  render([h("div", { tabindex: "0", on })]);
  assert.equal(doc.press(" ").defaultPrevented, false);
});

Deno.test("without keys, a keydown that gives an action keeps its default", () => {
  const { doc, root, actions, render } = setup();
  render([h("textarea", {
    name: "note",
    value: "",
    on: { keydown: keydown(false) },
  })]);
  root.all("textarea")[0]!.focus();
  assert.equal(doc.press("Enter").defaultPrevented, false);
  assert.deepEqual(actions, [{ type: "played" }]);
});

Deno.test("an element behind a modal neither acts nor stops a key", () => {
  const { doc, root, actions, render } = setup();
  render([
    h("li", {
      tabindex: "0",
      keys: "own",
      on: { keydown: { type: "played" } },
    }),
    h("div", { overlay: { kind: "modal", close: { type: "played" } } }),
  ]);
  root.all("li")[0]!.focus();
  assert.equal(doc.press(" ").defaultPrevented, false);
  assert.deepEqual(actions, []);
});

// Rows in an overlay, the first of which takes the key `taken`.
function overlaid(kind: "modal" | "menu", taken: string) {
  const { doc, root, actions, render } = setup();
  const row = (on: boolean) =>
    h("li", {
      tabindex: "0",
      keys: "own",
      on: {
        keydown: (e) => on && e.key === taken ? { type: "played" } : null,
      },
    });
  render([
    h("div", { overlay: { kind, close: { type: "closed" } } }, [
      row(true),
      row(false),
    ]),
  ]);
  const [first] = root.all("li");
  first!.focus();
  return { doc, first, actions };
}

Deno.test("in a menu, a row's Escape that gives an action does not close it", () => {
  const { doc, actions } = overlaid("menu", "Escape");
  assert.equal(doc.press("Escape").defaultPrevented, true);
  assert.deepEqual(actions, [{ type: "played" }], "no close");
});

Deno.test("in a modal, a row's Tab that gives an action keeps the focus", () => {
  const { doc, first, actions } = overlaid("modal", "Tab");
  assert.equal(doc.press("Tab").defaultPrevented, true);
  assert.deepEqual(actions, [{ type: "played" }]);
  assert.equal(doc.activeElement, first, "the focus stays on the row");
});

// Checked by `deno check`: each line stops compiling if the types get looser.
export function keysPerTag(): void {
  // @ts-expect-error a button gives no keydown
  h("button", { type: "button", keys: "own" });
  // @ts-expect-error a paragraph gives no keydown
  h("p", { keys: "own" });
  // @ts-expect-error an element owns its keys or not
  h("div", { keys: "all" });
}
