import assert from "node:assert/strict";
import { renderer } from "../src/reconcile.ts";
import { memo, type View, viewsOf } from "../src/view.ts";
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

Deno.test("a new element with a token from the last draw doesn't take the focus", () => {
  const { doc, root, render } = setup();
  render([h("button", { type: "button" }, "Here"), ...rows(["a"], "a", 5)]);
  const button = root.all("button")[0]!;
  button.focus();
  render([h("button", { type: "button" }, "Here"), ...rows(["b"], "b", 5)]);
  assert.equal(doc.activeElement, button);
  assert.deepEqual(root.all("li")[0]!.focusCalls, []);
});

Deno.test("a new element with a new token takes the focus and is scrolled", () => {
  const { doc, root, render } = setup();
  render([h("button", { type: "button" }, "Here")]);
  root.all("button")[0]!.focus();
  render([h("button", { type: "button" }, "Here"), ...rows(["a"], "a", 5)]);
  const a = root.all("li")[0]!;
  assert.equal(doc.activeElement, a);
  assert.deepEqual(a.focusCalls, [{ preventScroll: true }]);
  assert.deepEqual(a.scrolls, nearest);
});

Deno.test("on the first draw, a new element with a token doesn't take the focus", () => {
  const { doc, root, render } = setup();
  render(rows(["a", "b"], "a", 0));
  assert.notEqual(doc.activeElement, root.all("li")[0]);
  assert.deepEqual(root.all("li")[0]!.focusCalls, []);
});

Deno.test("a list drawn anew with its old token leaves the focus where it is", () => {
  const { doc, root, render } = setup();
  const page = (keys: string[]) => [
    h("button", { type: "button" }, "Elsewhere"),
    h("ul", {}, rows(keys, keys[0]!, 3)),
  ];
  render(page(["a", "b"]));
  const button = root.all("button")[0]!;
  button.focus();
  render(page(["c", "d"]));
  assert.equal(doc.activeElement, button);
  assert.deepEqual(root.all("li")[0]!.focusCalls, []);
});

Deno.test("a step to a row not drawn yet focuses it in the draw that creates it", () => {
  const { doc, root, render } = setup();
  // A page of two rows; the state steps from the last row to the first of the next page.
  const page = (keys: string[], current: string, asked: number) => [
    h("ul", {}, rows(keys, current, asked)),
  ];
  render(page(["a", "b"], "a", 0));
  render(page(["a", "b"], "b", 1));
  assert.equal(doc.activeElement, root.all("li")[1]);
  render(page(["c", "d"], "c", 2));
  const c = root.all("li")[0]!;
  assert.equal(doc.activeElement, c);
  assert.deepEqual(c.scrolls, nearest);
});

Deno.test("a new element with a new token behind an open modal doesn't take the focus", () => {
  const { doc, root, render } = setup();
  const page = (keys: string[], asked: number) => [
    ...rows(keys, keys[0]!, asked),
    h(
      "div",
      { key: "m", overlay: { kind: "modal", close: { type: "closed" } } },
      h("button", { type: "button" }, "Cancel"),
    ),
  ];
  render(page(["a"], 0));
  render(page(["a"], 0));
  const cancel = root.all("button")[0]!;
  cancel.focus();
  render(page(["b"], 1));
  assert.equal(doc.activeElement, cancel);
  assert.deepEqual(root.all("li")[0]!.focusCalls, []);
});

Deno.test("a token in a row that a memo skips stays seen", () => {
  const { doc, root, render } = setup();
  const row = (t: { key: string; asked: number }) =>
    h("li", { key: t.key, tabindex: "0", focus: { when: t.asked } }, t.key);
  const a = { key: "a", asked: 7 };
  const page = (others: string[]) => [
    h("button", { type: "button" }, "Elsewhere"),
    h("ul", {}, memo("li", "a", row, a)),
    ...others.map((key) => h("p", { key }, key)),
  ];
  render(page([]));
  render(page(["x"]));
  const button = root.all("button")[0]!;
  button.focus();
  // The memo skipped row a in the draw before; a new row with its token doesn't ask.
  render([...page(["x"]), ...rows(["n"], "n", 7)]);
  assert.equal(doc.activeElement, button);
  assert.deepEqual(root.all("li")[1]!.focusCalls, []);
});

Deno.test("among new and kept elements that ask, the last in document order wins", () => {
  const { doc, root, render } = setup();
  const page = (asked: number, created: boolean) => [
    h("div", { key: "kept", tabindex: "-1", focus: { when: asked } }),
    ...(created ? rows(["n"], "n", asked + 100) : []),
    h("div", { key: "after", tabindex: "-1", focus: { when: -asked } }),
  ];
  render(page(0, false));
  // A new row asks between two kept elements; the last kept one wins.
  render(page(1, true));
  assert.equal(doc.activeElement, root.all("div")[1]);
  // The new row last in order wins over a kept one before it.
  render([
    h("div", { key: "kept", tabindex: "-1", focus: { when: 2 } }),
    ...rows(["m"], "m", 200),
  ]);
  assert.equal(doc.activeElement, root.all("li")[0]);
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

Deno.test("a dropped focused row gives the focus to its neighbour without a scroll", () => {
  const { doc, root, render } = setup();
  const list = (keys: string[]) =>
    keys.map((key) => h("li", { key, tabindex: "0" }, key));
  render(list(["a", "b", "c"]));
  const [, b, c] = root.all("li");
  b!.focus();
  render(list(["a", "c"]));
  assert.equal(doc.activeElement, c);
  assert.deepEqual(c!.focusCalls, [{ preventScroll: true }]);
  assert.deepEqual(c!.scrolls, []);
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

Deno.test("a new tag with the same key is created, so a token seen before doesn't ask", () => {
  const { doc, root, render } = setup();
  render([
    h("button", { type: "button", focus: { when: 1 } }, "Other"),
    h("li", { key: "x", tabindex: "-1", focus: { when: 0 } }),
  ]);
  // Kept, x would ask, its token changed from 0 to 1; created, 1 was drawn before.
  render([
    h("button", { type: "button" }, "Other"),
    h("div", { key: "x", tabindex: "-1", focus: { when: 1 } }),
  ]);
  const div = root.all("div")[0]!;
  assert.notEqual(doc.activeElement, div);
  assert.deepEqual(div.focusCalls, []);
});

Deno.test("rows a filter hides for a draw come back without taking the focus", () => {
  const { doc, root, render } = setup();
  const page = (filter: string) => [
    h("input", { name: "filter", value: filter }),
    h("ul", {}, rows(["ab", "ac"].filter((k) => k.includes(filter)), "ab", 4)),
  ];
  render(page(""));
  const field = root.all("input")[0]!;
  field.focus();
  render(page("x"));
  assert.equal(root.all("li").length, 0);
  render(page(""));
  assert.equal(doc.activeElement, field);
  assert.deepEqual(root.all("li")[0]!.focusCalls, []);
});

Deno.test("a tab away for two draws and back doesn't take the focus", () => {
  const { doc, root, render } = setup();
  const tabs = (shown: "list" | "other") => [
    h("button", { type: "button" }, "Tab"),
    ...(shown === "list" ? rows(["a", "b"], "b", 9) : [h("p", {}, "Other")]),
  ];
  render(tabs("list"));
  const tab = root.all("button")[0]!;
  tab.focus();
  render(tabs("other"));
  render(tabs("other"));
  render(tabs("list"));
  assert.equal(doc.activeElement, tab);
  assert.deepEqual(root.all("li")[1]!.focusCalls, []);
});
