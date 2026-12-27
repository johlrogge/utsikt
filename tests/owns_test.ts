import assert from "node:assert/strict";
import { renderer } from "../src/reconcile.ts";
import { viewsOf } from "../src/view.ts";
import { FakeDocument } from "./dom.ts";

type Action =
  | { type: "played" }
  | { type: "moved"; by: number }
  | { type: "closed" }
  | { type: "opened" };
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

Deno.test("with owns keydown, a keydown that gives an action stops its default", () => {
  const { doc, root, actions, render } = setup();
  render([
    h("li", {
      tabindex: "0",
      owns: ["keydown"],
      on: { keydown: keydown(true) },
    }),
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

Deno.test("owns keydown follows the latest view", () => {
  const { doc, root, render } = setup();
  const on = { keydown: { type: "played" } } as const;
  render([h("div", { tabindex: "0", owns: ["keydown"], on })]);
  root.all("div")[0]!.focus();
  assert.equal(doc.press(" ").defaultPrevented, true);
  render([h("div", { tabindex: "0", on })]);
  assert.equal(doc.press(" ").defaultPrevented, false);
});

Deno.test("without owns, a keydown that gives an action keeps its default", () => {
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
      owns: ["keydown"],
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
      owns: ["keydown"],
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

// The card of README.md: a link to the album, with a play button inside it.
const card = (
  button: { owns?: readonly "click"[]; play: Action | null },
) =>
  h("a", { href: "/albums/1" }, [
    h("button", {
      type: "button",
      owns: button.owns,
      on: { click: () => button.play },
    }, "Play"),
  ]);

Deno.test("with owns click, a click that gives an action stops its default", () => {
  const { root, actions, render } = setup();
  render([card({ owns: ["click"], play: { type: "played" } })]);
  const click = root.all("button")[0]!.click();
  assert.equal(click.defaultPrevented, true, "the link does not follow");
  assert.equal(click.propagationStopped, false, "the click still bubbles");
  assert.deepEqual(actions, [{ type: "played" }]);
});

Deno.test("with owns click, a click that gives null keeps its default", () => {
  const { root, actions, render } = setup();
  render([card({ owns: ["click"], play: null })]);
  assert.equal(root.all("button")[0]!.click().defaultPrevented, false);
  assert.deepEqual(actions, []);
});

Deno.test("without owns, a click that gives an action keeps its default", () => {
  const { root, actions, render } = setup();
  render([card({ play: { type: "played" } })]);
  assert.equal(root.all("button")[0]!.click().defaultPrevented, false);
  assert.deepEqual(actions, [{ type: "played" }]);
});

Deno.test("an empty owns owns nothing", () => {
  const { root, actions, render } = setup();
  render([card({ owns: [], play: { type: "played" } })]);
  assert.equal(root.all("button")[0]!.click().defaultPrevented, false);
  assert.deepEqual(actions, [{ type: "played" }]);
});

Deno.test("owns click follows the latest view", () => {
  const { root, render } = setup();
  render([card({ owns: ["click"], play: { type: "played" } })]);
  assert.equal(root.all("button")[0]!.click().defaultPrevented, true);
  render([card({ play: { type: "played" } })]);
  assert.equal(root.all("button")[0]!.click().defaultPrevented, false);
});

Deno.test("an owned click still reaches an enclosing click action", () => {
  const { root, actions, render } = setup();
  render([
    h("div", { on: { click: { type: "opened" } } }, [
      card({ owns: ["click"], play: { type: "played" } }),
    ]),
  ]);
  assert.equal(root.all("button")[0]!.click().defaultPrevented, true);
  assert.deepEqual(actions, [{ type: "played" }, { type: "opened" }]);
});

Deno.test("a button behind a modal neither acts nor stops the click", () => {
  const { root, actions, render } = setup();
  render([
    card({ owns: ["click"], play: { type: "played" } }),
    h("div", { overlay: { kind: "modal", close: { type: "opened" } } }),
  ]);
  assert.equal(root.all("button")[0]!.click().defaultPrevented, false);
  assert.deepEqual(actions, []);
});

Deno.test("one element owns both its keys and its clicks", () => {
  const { doc, root, actions, render } = setup();
  render([
    h("div", {
      tabindex: "0",
      owns: ["keydown", "click"],
      on: { keydown: { type: "played" }, click: { type: "opened" } },
    }),
  ]);
  const div = root.all("div")[0]!;
  div.focus();
  assert.equal(doc.press(" ").defaultPrevented, true);
  assert.equal(div.click().defaultPrevented, true);
  assert.deepEqual(actions, [{ type: "played" }, { type: "opened" }]);
});

Deno.test("owning the keys leaves the clicks, and the other way round", () => {
  const { doc, root, render } = setup();
  const on = {
    keydown: { type: "played" },
    click: { type: "opened" },
  } as const;
  render([h("div", { tabindex: "0", owns: ["keydown"], on })]);
  const div = root.all("div")[0]!;
  div.focus();
  assert.equal(div.click().defaultPrevented, false);
  render([h("div", { tabindex: "0", owns: ["click"], on })]);
  assert.equal(doc.press(" ").defaultPrevented, false);
});

// Checked by `deno check`: each line stops compiling if the types get looser.
export function ownsPerTag(): void {
  // @ts-expect-error a button gives no keydown
  h("button", { type: "button", owns: ["keydown"] });
  // @ts-expect-error a link gives no click
  h("a", { href: "/", owns: ["click"] });
  // @ts-expect-error a text field gives no click
  h("textarea", { name: "note", value: "", owns: ["click"] });
  // @ts-expect-error an input gives no click
  h("input", { type: "text", name: "q", value: "", owns: ["click"] });
  // @ts-expect-error a paragraph gives neither, so it takes no owns at all
  h("p", { owns: [] });
  // @ts-expect-error an element owns only keydown and click
  h("div", { owns: ["pointerdown"] });
  // @ts-expect-error an element owns events, not "own"
  h("div", { owns: "own" });
}
