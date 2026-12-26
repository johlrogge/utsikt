import assert from "node:assert/strict";
import { keyed } from "../src/overlay.ts";
import { renderer } from "../src/reconcile.ts";
import { type View, viewsOf } from "../src/view.ts";
import { onKey } from "../src/keys.ts";
import { FakeDocument, type FakeElement } from "./dom.ts";

type Action =
  | { type: "opened" }
  | { type: "closed"; which: string }
  | { type: "pressed"; which: string };
const h = viewsOf<Action>();

function setup(doc = new FakeDocument()) {
  const root = doc.createElement("main");
  const actions: Action[] = [];
  const render = renderer<Action>(root, doc, (action) => actions.push(action));
  const find = (text: string) =>
    root.all("button").find((b) => b.text === text)!;
  return { doc, root, actions, render, find };
}

const button = (
  which: string,
  disabled: "enabled" | "disabled" = "enabled",
): View<Action> =>
  h("button", {
    type: "button",
    key: which,
    disabled,
    on: { click: { type: "pressed", which } },
  }, which);

const closed = (which: string): Action => ({ type: "closed", which });

const modal = (
  which: string,
  ...children: (View<Action> | null)[]
): View<Action> =>
  h("div", {
    key: which,
    role: "dialog",
    "aria-modal": "true",
    overlay: { kind: "modal", close: closed(which) },
  }, ...children);

const menu = (which: string, ...children: View<Action>[]): View<Action> =>
  h("div", {
    key: which,
    role: "menu",
    overlay: { kind: "menu", close: closed(which) },
  }, ...children);

/** A page with an Open button, and the dialog when it is open. */
function confirm(open: boolean): View<Action>[] {
  return [
    button("Open"),
    open
      ? modal(
        "confirm",
        h("p", {}, "Sure?"),
        button("Cancel"),
        button("Off", "disabled"),
        button("OK"),
        button("Help"),
      )
      : null,
    button("After"),
  ].filter((view) => view !== null);
}

/** Draws the page with the dialog open, opened from the focused Open button. */
function opened() {
  const page = setup();
  page.render(confirm(false));
  page.find("Open").focus();
  page.render(confirm(true));
  return page;
}

Deno.test("opening gives the focus to the first element in it that can have it", () => {
  const { doc, find } = opened();
  assert.equal(doc.activeElement, find("Cancel"));
  assert.deepEqual(find("Cancel").focusCalls, [{ preventScroll: true }]);
  assert.deepEqual(find("Cancel").scrolls, []);
});

Deno.test("Esc gives the top overlay's close, and only the top one's", () => {
  const { doc, actions, render } = setup();
  render([modal("a", button("A")), modal("b", button("B"))]);
  doc.press("Escape");
  assert.deepEqual(actions, [closed("b")]);
});

Deno.test("an Esc that a field inside turns into an action gives no close", () => {
  const { doc, actions, render, root } = setup();
  const clear = { type: "pressed", which: "clear" } as const;
  render([modal(
    "a",
    h("input", {
      name: "q",
      value: "",
      on: { keydown: onKey<Action>({ Escape: clear }) },
    }),
  )]);
  assert.equal(doc.activeElement, root.all("input")[0]);
  doc.press("Escape");
  assert.deepEqual(actions, [clear]);
});

Deno.test("closing gives the focus back to the opener", () => {
  const { doc, render, find } = opened();
  render(confirm(false));
  assert.equal(doc.activeElement, find("Open"));
  // The test's own focus first, and then the renderer's, which doesn't scroll.
  assert.deepEqual(find("Open").focusCalls, [undefined, {
    preventScroll: true,
  }]);
  assert.deepEqual(find("Open").scrolls, []);
});

Deno.test("nested: closing the inner one focuses its opener, closing both the outer's", () => {
  const { doc, render, find } = setup();
  const page = (a: boolean, b: boolean) =>
    [
      button("Open"),
      a ? modal("a", button("More"), b ? modal("b", button("B")) : null) : null,
    ].filter((view) => view !== null);
  render(page(false, false));
  find("Open").focus();
  render(page(true, false));
  assert.equal(doc.activeElement, find("More"));
  render(page(true, true));
  assert.equal(doc.activeElement, find("B"));
  render(page(true, false));
  assert.equal(doc.activeElement, find("More"));
  render(page(true, true));
  render(page(false, false));
  assert.equal(doc.activeElement, find("Open"));
});

Deno.test("with the opener gone, the focus goes to the nearest element", () => {
  const { doc, render, find } = opened();
  render(confirm(false).slice(1));
  assert.equal(doc.activeElement, find("After"));
});

Deno.test("closing while the focus is outside the overlay leaves it there", () => {
  const { doc, render, find } = setup();
  render([button("Open"), menu("m", button("Item"))]);
  find("Open").focus();
  render([button("Open")]);
  assert.equal(doc.activeElement, find("Open"));
  render([button("Open"), button("After"), menu("m", button("Item"))]);
  find("After").focus();
  render([button("Open"), button("After")]);
  assert.equal(doc.activeElement, find("After"));
});

Deno.test("Tab wraps inside a modal, both ways, past a disabled button", () => {
  const { doc, find } = opened();
  const tab = (shiftKey = false) => {
    assert.equal(doc.press("Tab", { shiftKey }).defaultPrevented, true);
    return (doc.activeElement as FakeElement).text;
  };
  assert.deepEqual([tab(), tab(), tab()], ["OK", "Help", "Cancel"]);
  assert.deepEqual([tab(true), tab(true), tab(true)], ["Help", "OK", "Cancel"]);
  assert.equal(doc.activeElement, find("Cancel"));
  // Tab scrolls as the browser's own does: the first focus was the opening's.
  assert.deepEqual(find("OK").focusCalls, [undefined, undefined]);
  assert.deepEqual(find("Cancel").focusCalls.slice(1), [undefined, undefined]);
});

Deno.test("Tab from outside a modal goes to its first element", () => {
  const { doc, find } = opened();
  doc.activeElement = null;
  doc.press("Tab");
  assert.equal(doc.activeElement, find("Cancel"));
  find("Open").focus();
  doc.press("Tab", { shiftKey: true });
  assert.equal(doc.activeElement, find("Cancel"));
  // The opening's focus doesn't scroll; Tab's does.
  assert.deepEqual(find("Cancel").focusCalls, [
    { preventScroll: true },
    { preventScroll: false },
    { preventScroll: false },
  ]);
});

Deno.test("behind a modal, a click gives nothing; inside, it does", () => {
  const { actions, find } = opened();
  find("Open").click();
  find("After").fire("click");
  find("OK").click();
  assert.deepEqual(actions, [{ type: "pressed", which: "OK" }]);
});

Deno.test("a menu in a modal still keeps the page behind from giving actions", () => {
  const { actions, render, find } = setup();
  render([button("Behind"), modal("a", menu("m", button("Item")))]);
  find("Behind").click();
  assert.deepEqual(actions, [closed("m")]);
  find("Item").click();
  assert.deepEqual(actions.slice(1), [{ type: "pressed", which: "Item" }]);
});

Deno.test("a renderer without overlays leaves keys alone", () => {
  const { doc, actions, render, find } = setup();
  render([button("A"), button("B")]);
  find("A").focus();
  assert.equal(doc.press("Tab").defaultPrevented, false);
  doc.press("Escape");
  assert.equal(doc.activeElement, find("A"));
  assert.deepEqual(actions, []);
});

Deno.test("two renderers on one document each mind their own overlays", () => {
  const doc = new FakeDocument();
  const one = setup(doc);
  const two = setup(doc);
  one.render([modal("a", button("A"))]);
  two.render([button("B")]);
  doc.press("Escape");
  two.find("B").click();
  assert.deepEqual(one.actions, [closed("a")]);
  assert.deepEqual(two.actions, [{ type: "pressed", which: "B" }]);
});

Deno.test("a menu: a click outside closes it, one inside doesn't, Esc does", () => {
  const { doc, root, actions, render, find } = setup();
  const text = h("p", {}, "Text");
  render([text, button("More")]);
  find("More").focus();
  render([text, button("More"), menu("m", button("Rename"), button("Delete"))]);
  assert.equal(doc.activeElement, find("Rename"));
  find("Rename").click();
  assert.deepEqual(actions, [{ type: "pressed", which: "Rename" }]);
  root.all("p")[0]!.click();
  assert.deepEqual(actions.slice(1), [closed("m")]);
  doc.press("Escape");
  assert.deepEqual(actions.slice(2), [closed("m")]);
  render([text, button("More")]);
  assert.equal(doc.activeElement, find("More"));
});

Deno.test("a menu drawn between the opener's listener and the document's stays open", () => {
  // Draws inside dispatch, as a host that draws in a microtask does in a browser.
  const doc = new FakeDocument();
  const root = doc.createElement("main");
  let open = false;
  const view = () =>
    [
      h("p", {}, "Text"),
      button("More"),
      open ? menu("m", button("Item")) : null,
    ].filter((v) => v !== null);
  const render = renderer<Action>(root, doc, (action) => {
    open = action.type === "pressed" ? !open : false;
    render(view());
  });
  render(view());
  const more = () => root.all("button")[0]!;
  more().click();
  assert.equal(open, true);
  root.all("p")[0]!.click();
  assert.equal(open, false);
  more().click();
  more().click();
  assert.equal(open, false);
  assert.equal(root.all("button").length, 1);
});

Deno.test("a click that swaps one menu for another, drawn at once, keeps the new one", () => {
  const doc = new FakeDocument();
  const root = doc.createElement("main");
  let open = "";
  const view = () =>
    [
      button("A"),
      button("B"),
      open === "" ? null : menu(open, button(`${open} item`)),
    ].filter((v) => v !== null);
  const render = renderer<Action>(root, doc, (action) => {
    open = action.type === "pressed" ? action.which : "";
    render(view());
  });
  render(view());
  root.all("button")[0]!.click();
  root.all("button")[1]!.click();
  assert.equal(open, "B");
});

Deno.test("a click outside a menu closes it, however the page stops it", () => {
  for (const stop of ["stopPropagation", "stopImmediatePropagation"] as const) {
    const { root, actions, render, find } = setup();
    render([h("p", {}, "Drag"), button("More"), menu("m", button("Rename"))]);
    // A drag handle of the page's own, outside utsikt, that stops every click.
    root.all("p")[0]!.addEventListener("click", (e) => e[stop]());
    root.all("p")[0]!.click();
    assert.deepEqual(actions, [closed("m")]);
    find("Rename").addEventListener("click", (e) => e[stop]());
    find("Rename").click();
    assert.deepEqual(actions.slice(1), [{ type: "pressed", which: "Rename" }]);
  }
});

Deno.test("a click stopped before utsikt hears it still closes the menu", () => {
  const { doc, root, actions, render } = setup();
  doc.addEventListener("click", (e) => e.stopPropagation(), { capture: true });
  render([h("p", {}, "Text"), menu("m", button("Rename"))]);
  root.all("p")[0]!.click();
  assert.deepEqual(actions, [closed("m")]);
});

Deno.test("the opener's own action comes before the close, even when it stops the click", () => {
  const { root, actions, render } = setup();
  const toggle = h("button", {
    type: "button",
    on: {
      click: (e) => {
        e.stopPropagation();
        return { type: "pressed", which: "More" };
      },
    },
  }, "More");
  render([toggle, menu("m", button("Rename"))]);
  root.all("button")[0]!.click();
  assert.deepEqual(actions, [{ type: "pressed", which: "More" }, closed("m")]);
});

Deno.test("a click element that gives no action still closes the menu", () => {
  const { root, actions, render } = setup();
  render([
    h("li", { on: { click: () => null } }, "Text"),
    menu("m", button("Rename")),
  ]);
  root.all("li")[0]!.click();
  assert.deepEqual(actions, [closed("m")]);
});

Deno.test("with click actions nested, the close comes after the innermost one's", () => {
  const { actions, render, find } = setup();
  render([
    h(
      "li",
      { on: { click: { type: "pressed", which: "row" } } },
      button("Play"),
    ),
    menu("m", button("Rename")),
  ]);
  find("Play").click();
  assert.deepEqual(actions, [
    { type: "pressed", which: "Play" },
    closed("m"),
    { type: "pressed", which: "row" },
  ]);
});

Deno.test("a host that draws on Esc doesn't keep it from the page's later listeners", () => {
  const doc = new FakeDocument();
  const root = doc.createElement("main");
  let open = true;
  const view = () => open ? [menu("m", button("Rename"))] : [];
  const render = renderer<Action>(root, doc, () => {
    open = false;
    render(view());
  });
  render(view());
  const heard: string[] = [];
  doc.addEventListener("keydown", () => heard.push("page"));
  doc.press("Escape");
  assert.equal(open, false);
  assert.deepEqual(heard, ["page"]);
});

Deno.test("an Esc that utsikt turns into close goes on to the page's listeners", () => {
  const { doc, actions, render } = setup();
  render([menu("m", button("Rename"))]);
  const heard: string[] = [];
  doc.addEventListener("keydown", () => heard.push("page"));
  const esc = doc.press("Escape");
  assert.deepEqual(actions, [closed("m")]);
  assert.deepEqual(heard, ["page"]);
  assert.equal(esc.propagationStopped, false);
});

Deno.test("a menu with nothing enabled takes the focus itself, with tabindex -1", () => {
  const { doc, root, render, find } = setup();
  const loading = (items: View<Action>[]) =>
    h("div", {
      key: "m",
      role: "menu",
      tabindex: "-1",
      overlay: { kind: "menu", close: closed("m") },
    }, ...items);
  render([button("More")]);
  find("More").focus();
  render([button("More"), loading([button("Loading…", "disabled")])]);
  assert.equal(doc.activeElement, root.all("div")[0]);
  render([button("More")]);
  render([button("More"), loading([button("Rename")])]);
  assert.equal(doc.activeElement, find("Rename"));
});

Deno.test("Tab in a modal passes by an element with tabindex -1", () => {
  const { doc, render, find } = setup();
  render([h(
    "section",
    {
      tabindex: "-1",
      overlay: { kind: "modal", close: closed("d") },
    },
    button("A"),
    button("B"),
  )]);
  assert.equal(doc.activeElement, find("A"));
  doc.press("Tab");
  doc.press("Tab");
  assert.equal(doc.activeElement, find("A"));
});

Deno.test("a row with tabindex 0 is in the Tab order of a modal, its -1 button isn't", () => {
  const { doc, root, actions, render } = setup();
  const row = h(
    "li",
    {
      tabindex: "0",
      role: "button",
      "aria-haspopup": "menu",
      "aria-keyshortcuts": "Delete",
      title: "Soul Frequency",
      on: {
        click: { type: "pressed", which: "row" },
        focusin: { type: "opened" },
      },
    },
    h("span", { title: "Soul Frequency" }, "Soul Frequency"),
    h("button", {
      type: "button",
      tabindex: "-1",
      title: "More",
      "aria-disabled": "false",
    }, "⋯"),
  );
  render([h(
    "section",
    {
      overlay: { kind: "modal", close: closed("d") },
    },
    button("A"),
    h("ul", {}, row),
  )]);
  assert.equal(doc.activeElement, root.all("button")[0]);
  doc.press("Tab");
  assert.equal(doc.activeElement, root.all("li")[0]);
  doc.press("Tab");
  assert.equal(doc.activeElement, root.all("button")[0]);
  root.all("li")[0]!.click();
  assert.deepEqual(actions, [{ type: "opened" }, {
    type: "pressed",
    which: "row",
  }]);
});

const track = (id: string) =>
  h(
    "li",
    { key: id, tabindex: "0", role: "button" },
    id,
    h("button", {
      type: "button",
      tabindex: "-1",
    }, "More"),
  );

Deno.test("a modal whose first element is a row focuses the row, not its hidden button", () => {
  const { doc, root, render } = setup();
  render([h("section", {
    overlay: { kind: "modal", close: closed("d") },
  }, h("ul", {}, track("a"), track("b")))]);
  assert.equal(doc.activeElement, root.all("li")[0]);
});

Deno.test("removing the focused row focuses the next row, not its hidden button", () => {
  const { doc, root, render } = setup();
  render([h("ul", {}, track("a"), track("b"))]);
  root.all("li")[0]!.focus();
  render([h("ul", {}, track("b"))]);
  assert.equal(doc.activeElement, root.all("li")[0]);
});

Deno.test("a menu doesn't keep Tab inside", () => {
  const { doc, render, find } = setup();
  render([button("More"), menu("m", button("Rename"), button("Delete"))]);
  const tab = doc.press("Tab");
  assert.equal(tab.defaultPrevented, false);
  assert.equal(doc.activeElement, find("Rename"));
});

Deno.test("keyed: Esc closes, Tab moves in a modal only, wherever it is", () => {
  const press = (key: string, shiftKey = false) => ({ key, shiftKey });
  const a = { type: "x" };
  const modal = { kind: "modal", close: a } as const;
  const menu = { kind: "menu", close: a } as const;
  const gesture = { kind: "gesture", close: a } as const;
  assert.equal(keyed(press("Escape"), []), null);
  assert.deepEqual(keyed(press("Escape"), [menu]), { type: "close" });
  assert.deepEqual(keyed(press("Tab", true), [modal]), { type: "tab", by: -1 });
  assert.equal(keyed(press("Tab"), [menu]), null);
  assert.equal(keyed(press("Tab"), [gesture]), null);
  assert.deepEqual(keyed(press("Tab"), [modal, gesture]), {
    type: "tab",
    by: 1,
  });
  assert.equal(keyed(press("Enter"), [modal]), null);
});

// Checked by `deno check`: each line stops compiling if the types get looser.
export function typedOverlays(): void {
  h("section", { overlay: { kind: "menu", close: closed("s") } });
  h("li", { overlay: { kind: "gesture", close: closed("row") } });
  const close = closed("");
  // @ts-expect-error a button is not an overlay
  h("button", { type: "button", overlay: { kind: "modal", close } });
  // @ts-expect-error not one of the actions
  h("div", { overlay: { kind: "modal", close: { type: "other" } } });
  // @ts-expect-error an overlay is a modal, a menu or a gesture
  h("div", { overlay: { kind: "popup", close: closed("") } });
}

Deno.test("the document hears from a renderer only while an overlay is open", () => {
  const { doc, render } = setup();
  const count = () => doc.listeners.length + doc.capturing.length;
  render(confirm(false));
  assert.equal(count(), 0);
  render(confirm(true));
  assert.equal(count(), 2);
  render([menu("m", button("A")), ...confirm(true)]);
  assert.equal(count(), 2);
  render(confirm(false));
  assert.equal(count(), 0);
  render(confirm(true));
  render([]);
  assert.equal(count(), 0);
  render(rows("a"));
  assert.equal(count(), 2);
  render(rows(null));
  assert.equal(count(), 0);
});

Deno.test("a dropped renderer leaves nothing on the document", () => {
  const doc = new FakeDocument();
  for (let visit = 0; visit < 3; visit++) {
    const { render } = setup(doc);
    render(confirm(true));
    render([]);
  }
  assert.equal(doc.listeners.length + doc.capturing.length, 0);
});

const gesture = (which: string) => ({
  overlay: { kind: "gesture", close: closed(which) },
} as const);

/** A list of rows with a handle each, the one at `dragging` drawn as a gesture. */
function rows(
  dragging: string | null,
  ...more: View<Action>[]
): View<Action>[] {
  return [
    ...["a", "b"].map((which) =>
      h("div", {
        key: which,
        ...dragging === which ? gesture(which) : {},
      }, button(`Handle ${which}`))
    ),
    button("After"),
    ...more,
  ];
}

Deno.test("a gesture gives its close on Esc, and keeps its node", () => {
  const { doc, root, actions, render } = setup();
  render(rows(null));
  const row = root.all("div")[0];
  render(rows("a"));
  assert.equal(root.all("div")[0], row);
  doc.press("Escape");
  assert.deepEqual(actions, [closed("a")]);
  render(rows(null));
  assert.equal(root.all("div")[0], row);
  doc.press("Escape");
  assert.deepEqual(actions, [closed("a")]);
});

Deno.test("a gesture moves no focus when it opens or closes", () => {
  const { doc, render, find } = setup();
  render(rows(null));
  find("After").focus();
  render(rows("a"));
  assert.equal(doc.activeElement, find("After"));
  find("Handle b").focus();
  render(rows(null));
  assert.equal(doc.activeElement, find("Handle b"));
});

Deno.test("a gesture doesn't close on a click outside, nor keep Tab inside", () => {
  const { doc, actions, render, find } = setup();
  render(rows("a"));
  find("After").click();
  assert.deepEqual(actions, [{ type: "pressed", which: "After" }]);
  assert.equal(doc.press("Tab").defaultPrevented, false);
});

Deno.test("with a menu opened above a gesture, Esc closes the menu first", () => {
  const { doc, actions, render } = setup();
  render(rows("a"));
  render(rows("a", menu("m", button("Item"))));
  doc.press("Escape");
  assert.deepEqual(actions, [closed("m")]);
  render(rows("a"));
  doc.press("Escape");
  assert.deepEqual(actions.slice(1), [closed("a")]);
});

Deno.test("Tab under a gesture in a modal wraps inside the modal", () => {
  const { doc, actions, render, find } = setup();
  const page = (dragging: boolean) => [
    button("Open"),
    modal(
      "d",
      button("First"),
      h(
        "div",
        { key: "row", ...dragging ? gesture("row") : {} },
        button("Row"),
      ),
      button("Last"),
    ),
  ];
  render(page(false));
  render(page(true));
  find("Last").focus();
  assert.equal(doc.press("Tab").defaultPrevented, true);
  assert.equal(doc.activeElement, find("First"));
  find("Open").click();
  assert.deepEqual(actions, []);
});

Deno.test("a gesture inside an open menu closes first on Esc, then the menu", () => {
  const { doc, actions, render } = setup();
  const page = (dragging: boolean) => [
    menu(
      "m",
      h(
        "div",
        { key: "row", ...dragging ? gesture("row") : {} },
        button("Row"),
      ),
    ),
  ];
  render(page(false));
  render(page(true));
  doc.press("Escape");
  assert.deepEqual(actions, [closed("row")]);
  render(page(false));
  doc.press("Escape");
  assert.deepEqual(actions.slice(1), [closed("m")]);
});

Deno.test("a menu opened over a gesture gives the focus back to its opener", () => {
  const { doc, render, find } = setup();
  render(rows("a"));
  find("After").focus();
  render(rows("a", menu("m", button("Item"))));
  assert.equal(doc.activeElement, find("Item"));
  render(rows("a"));
  assert.equal(doc.activeElement, find("After"));
});
