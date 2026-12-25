import assert from "node:assert/strict";
import { renderer } from "../src/reconcile.ts";
import { type View, viewsOf } from "../src/view.ts";
import { FakeDocument } from "./dom.ts";

type Action = { type: "closed" };
const h = viewsOf<Action>();

function setup() {
  const doc = new FakeDocument();
  const root = doc.createElement("main");
  const render = renderer<Action>(root, doc, () => {});
  return { doc, root, render };
}

const nearest = [{ block: "nearest" }];

// Rows with a roving tabindex: the current one asks for the focus with the count.
const rows = (keys: string[], current: string, asked: number): View<Action>[] =>
  keys.map((key) =>
    h("li", {
      key,
      tabindex: key === current ? "0" : "-1",
      ...(key === current ? { focus: { when: asked } } : {}),
    }, key)
  );

Deno.test("a changed token on a kept element focuses it and scrolls it into view", () => {
  const { doc, root, render } = setup();
  render(rows(["a", "b", "c"], "a", 0));
  render(rows(["a", "b", "c"], "b", 1));
  const b = root.all("li")[1]!;
  assert.equal(doc.activeElement, b);
  assert.deepEqual(b.focusCalls, [{ preventScroll: true }]);
  assert.deepEqual(b.scrolls, nearest);
});

Deno.test("the same token on later draws leaves a click elsewhere alone", () => {
  const { doc, root, render } = setup();
  const page = (asked: number) => [
    h("button", { type: "button" }, "Elsewhere"),
    h("ul", {}, rows(["a", "b"], "a", asked)),
  ];
  render(page(0));
  render(page(1));
  assert.equal(doc.activeElement, root.all("li")[0]);
  const button = root.all("button")[0]!;
  button.focus();
  render(page(1));
  render(page(1));
  assert.equal(doc.activeElement, button);
  assert.equal(root.all("li")[0]!.scrolls.length, 1);
});

Deno.test("a new element with a token doesn't take the focus", () => {
  const { doc, root, render } = setup();
  render([h("button", { type: "button" }, "Here")]);
  const button = root.all("button")[0]!;
  button.focus();
  render([h("button", { type: "button" }, "Here"), ...rows(["a"], "a", 5)]);
  assert.equal(doc.activeElement, button);
  assert.deepEqual(root.all("li")[0]!.scrolls, []);
});

Deno.test("of the elements that ask, the last in document order has the focus", () => {
  const { doc, root, render } = setup();
  const page = (asked: number, created: boolean): View<Action>[] => [
    h(
      "div",
      { tabindex: "-1", focus: { when: asked } },
      ...rows(["a"], "a", asked),
    ),
    ...(created
      ? [h("input", { name: "new", value: "", focus: "on-create" })]
      : []),
  ];
  render(page(0, false));
  // A row inside the list comes after the list.
  render(page(1, false));
  assert.equal(doc.activeElement, root.all("li")[0]);
  assert.deepEqual(root.all("div")[0]!.focusCalls, []);
  // A field created after the list comes after both, though it is created first.
  render(page(2, true));
  assert.equal(doc.activeElement, root.all("input")[0]);
});

Deno.test("an element behind an open modal doesn't take the focus", () => {
  const { doc, root, render } = setup();
  const modal = (inside: boolean) =>
    h(
      "div",
      { key: "m", overlay: { kind: "modal", close: { type: "closed" } } },
      h("button", { type: "button" }, "Cancel"),
      ...(inside
        ? [h("input", { name: "in", value: "", focus: "on-create" })]
        : []),
    );
  const page = (asked: number, inside: boolean, open: boolean) => [
    ...rows(["a"], "a", asked),
    h("input", {
      key: "behind",
      name: "behind",
      value: "",
      focus: "on-create",
    }),
    ...(open ? [modal(inside)] : []),
  ];
  render(page(0, false, false));
  render(page(0, false, true));
  const cancel = root.all("button")[0]!;
  assert.equal(doc.activeElement, cancel, "the new overlay's first element");
  render(page(1, false, true));
  assert.equal(doc.activeElement, cancel);
  assert.deepEqual(root.all("li")[0]!.focusCalls, []);
  // One inside the modal has it, while the row behind asks in the same draw.
  render(page(2, true, true));
  assert.equal(
    doc.activeElement,
    root.all("input").find((i) => i.getAttribute("name") === "in"),
  );
});

Deno.test("with nothing that asks, a new overlay's first element has the focus", () => {
  const { doc, root, render } = setup();
  const page = (open: boolean) => [
    ...rows(["a"], "a", 0),
    ...(open
      ? [h(
        "div",
        { overlay: { kind: "modal", close: { type: "closed" } } },
        h("button", { type: "button" }, "OK"),
      )]
      : []),
  ];
  render(page(false));
  render(page(true));
  assert.equal(doc.activeElement, root.all("button")[0]);
});

Deno.test("on-create focuses without scrolling, then scrolls to the nearest edge", () => {
  const { doc, root, render } = setup();
  render([h("input", { name: "n", value: "x", focus: "select-on-create" })]);
  const [field] = root.all("input");
  assert.equal(doc.activeElement, field);
  assert.deepEqual(field!.focusCalls, [{ preventScroll: true }]);
  assert.deepEqual(field!.scrolls, nearest);
  assert.deepEqual(field!.selection, [0, 1]);
});

Deno.test("an element that can't take the focus is skipped, and the next rule applies", () => {
  const { doc, root, render } = setup();
  const page = (asked: number, open: boolean) => [
    h("div", { key: "x", focus: { when: asked } }, "no tabindex"),
    ...(open
      ? [h(
        "div",
        { key: "o", overlay: { kind: "menu", close: { type: "closed" } } },
        h("button", { type: "button" }, "OK"),
      )]
      : []),
  ];
  render(page(0, false));
  render(page(1, true));
  assert.equal(doc.activeElement, root.all("button")[0]);
  assert.deepEqual(root.all("div")[0]!.scrolls, []);
});

Deno.test("focus takes a token on a row, and on-create only on a field or a button", () => {
  h("div", { focus: { when: "a" } });
  h("button", { type: "button", focus: { when: 1 } });
  // @ts-expect-error a row takes the focus on a token, not when created
  h("li", { focus: "on-create" });
  // @ts-expect-error a paragraph can't take the focus
  h("p", { focus: { when: 1 } });
});

// The list keys of README.md, with their state and update.
type Step = { type: "step"; from: string; by: number | "first" | "last" };
type Rows = {
  rows: readonly { key: string; title: string }[];
  current: string;
  asked: number;
};
const s = viewsOf<Step>();

const by = (e: KeyboardEvent): Step["by"] | null =>
  e.key === "ArrowDown" || e.key === "j"
    ? 1
    : e.key === "ArrowUp" || e.key === "k"
    ? -1
    : e.key === "Home"
    ? "first"
    : e.key === "End"
    ? "last"
    : null;

const list = (state: Rows) =>
  s(
    "ul",
    {},
    state.rows.map((row) =>
      s("li", {
        key: row.key,
        tabindex: row.key === state.current ? "0" : "-1",
        keys: "own",
        on: {
          keydown: (e) => {
            const step = by(e);
            return step === null
              ? null
              : { type: "step", from: row.key, by: step };
          },
        },
        ...(row.key === state.current ? { focus: { when: state.asked } } : {}),
      }, row.title)
    ),
  );

function step(state: Rows, a: Step): Rows {
  const at = state.rows.findIndex((row) => row.key === a.from);
  const last = state.rows.length - 1;
  const to = a.by === "first"
    ? 0
    : a.by === "last"
    ? last
    : Math.max(0, Math.min(last, at + a.by));
  return { ...state, current: state.rows[to]!.key, asked: state.asked + 1 };
}

Deno.test("list keys move the focus between rows, from the state", () => {
  const doc = new FakeDocument();
  const root = doc.createElement("main");
  let state: Rows = {
    rows: ["a", "b", "c"].map((key) => ({ key, title: key })),
    current: "a",
    asked: 0,
  };
  const render = renderer<Step>(root, doc, (action) => {
    state = step(state, action);
    render([list(state)]);
  });
  render([list(state)]);
  const li = () => root.all("li");
  li()[0]!.focus();
  assert.equal(doc.press("ArrowDown").defaultPrevented, true);
  assert.equal(doc.activeElement, li()[1]);
  assert.equal(li()[1]!.getAttribute("tabindex"), "0");
  doc.press("End");
  assert.equal(doc.activeElement, li()[2]);
  doc.press("k");
  assert.equal(doc.activeElement, li()[1]);
  // A step past the end still asks, and scrolls the row into view again.
  li()[0]!.focus();
  doc.press("Home");
  doc.press("ArrowUp");
  assert.equal(doc.activeElement, li()[0]);
  assert.equal(li()[0]!.scrolls.length, 2);
  assert.equal(doc.press("x").defaultPrevented, false);
});

Deno.test("a field created behind a modal that the same draw opens doesn't take the focus", () => {
  const { doc, root, render } = setup();
  render([]);
  render([
    h("input", {
      key: "behind",
      name: "behind",
      value: "",
      focus: "on-create",
    }),
    h(
      "div",
      { key: "m", overlay: { kind: "modal", close: { type: "closed" } } },
      h("button", { type: "button" }, "Cancel"),
    ),
  ]);
  assert.equal(doc.activeElement, root.all("button")[0]);
  assert.deepEqual(root.all("input")[0]!.focusCalls, []);
});

Deno.test("a row that moves while its token changes takes the focus", () => {
  const { doc, root, render } = setup();
  render(rows(["a", "b", "c"], "a", 0));
  const c = root.all("li")[2]!;
  render(rows(["c", "a", "b"], "c", 1));
  assert.equal(root.all("li")[0], c, "the row is kept, and moved");
  assert.equal(doc.activeElement, c);
  assert.deepEqual(c.scrolls, nearest);
});

Deno.test("a new tag with the same key is created, so its token doesn't ask", () => {
  const { doc, root, render } = setup();
  render([h("li", { key: "x", tabindex: "-1", focus: { when: 0 } })]);
  render([h("div", { key: "x", tabindex: "-1", focus: { when: 1 } })]);
  const div = root.all("div")[0]!;
  assert.notEqual(doc.activeElement, div);
  assert.deepEqual(div.focusCalls, []);
});
