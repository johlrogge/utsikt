import assert from "node:assert/strict";
import { renderer } from "../src/reconcile.ts";
import { type View, viewsOf } from "../src/view.ts";
import { FakeDocument, type FakeElement } from "./dom.ts";

type Action =
  | { type: "pressed"; id: number }
  | { type: "typed"; text: string }
  | { type: "chose"; files: File[] };
const h = viewsOf<Action>();

function setup() {
  const doc = new FakeDocument();
  const root = doc.createElement("main");
  const actions: Action[] = [];
  const render = renderer<Action>(root, doc, (action) => actions.push(action));
  return { doc, root, actions, render };
}

const field = (key: string, value = ""): View<Action> =>
  h("li", { key }, h("textarea", { name: key, value }));

const fields = (keys: string): View<Action>[] => [...keys].map((k) => field(k));

Deno.test("h gives plain data, with nested lists flattened and null left out", () => {
  assert.deepEqual(
    h("ul", { class: "x" }, [h("li", { key: 1 }, "a")], null, "b"),
    {
      tag: "ul",
      key: undefined,
      attrs: { class: "x" },
      on: {},
      overlay: undefined,
      focus: undefined,
      capture: undefined,
      owns: undefined,
      watch: undefined,
      autoscroll: undefined,
      paint: undefined,
      style: {},
      children: [
        {
          tag: "li",
          key: 1,
          attrs: {},
          on: {},
          overlay: undefined,
          focus: undefined,
          capture: undefined,
          owns: undefined,
          watch: undefined,
          autoscroll: undefined,
          paint: undefined,
          style: {},
          children: ["a"],
        },
        "b",
      ],
    },
  );
});

Deno.test("a changed view keeps its nodes", () => {
  const { root, render } = setup();
  render([h("p", { class: "a" }, "one")]);
  const [p] = root.all("p");
  const text = p!.children[0];
  render([h("p", { class: "b" }, "two")]);
  assert.equal(root.all("p")[0], p);
  assert.equal(p!.children[0], text);
  assert.equal(p!.getAttribute("class"), "b");
  assert.equal(root.text, "two");
});

Deno.test("keyed nodes follow their key through every order, insert and remove", () => {
  const orders = ["abc", "cab", "cba", "xbya", "b", "", "ab", "bca", "acb"];
  for (const from of orders) {
    for (const to of orders) {
      const { root, render } = setup();
      render(fields(from));
      const before = new Map(root.all("textarea").map((n) => [n.name, n]));
      render(fields(to));
      const after = root.all("textarea");
      assert.equal(after.map((n) => n.name).join(""), to, `${from} to ${to}`);
      for (const node of after) {
        assert.equal(node, before.get(node.name) ?? node, `${from} to ${to}`);
      }
    }
  }
});

Deno.test("focus and typed text survive any reorder around the field", () => {
  const orders = ["abc", "cab", "cba", "bca", "xbya", "yxb", "bxy", "b"];
  for (const from of orders) {
    for (const to of orders) {
      const { doc, root, render } = setup();
      render(fields(from));
      const typed = root.all("textarea").find((n) => n.name === "b")!;
      typed.type("half an ans");
      const writes = typed.valueWrites;
      render([...to].map((k) => field(k, k === "b" ? "half an ans" : "")));
      const order = root.all("textarea").map((n) => n.name).join("");
      assert.equal(order, to, `${from} to ${to}`);
      assert.equal(doc.activeElement, typed, `${from} to ${to}`);
      assert.equal(typed.value, "half an ans");
      assert.equal(typed.valueWrites, writes, "a write could move the cursor");
    }
  }
});

Deno.test("a view that already matches moves nothing", () => {
  const { root, render } = setup();
  render(fields("abc"));
  root.insertBefore = () => assert.fail("moved a node");
  render(fields("abc"));
  render(fields("ac"));
});

Deno.test("attributes are set, changed and removed", () => {
  const { root, render } = setup();
  const button = (disabled: "enabled" | "disabled", id?: string) =>
    h("button", { type: "button", disabled, ...(id ? { id } : {}) });
  render([button("disabled", "x")]);
  const [node] = root.all("button");
  assert.deepEqual([...node!.attributes], [
    ["type", "button"],
    ["disabled", "disabled"],
    ["id", "x"],
  ]);
  render([button("enabled")]);
  assert.deepEqual([...node!.attributes], [["type", "button"]]);
});

Deno.test("the word for off removes an attribute, and only for its own attribute", () => {
  const { root, render } = setup();
  const field = (readonly: "readonly" | "editable", title: string) =>
    h("input", { name: "t", value: "", readonly, title });
  render([field("readonly", "enabled")]);
  const [node] = root.all("input");
  assert.equal(node!.getAttribute("readonly"), "readonly");
  assert.equal(node!.getAttribute("title"), "enabled");
  render([field("editable", "editable")]);
  assert.equal(node!.getAttribute("readonly"), null);
  assert.equal(node!.getAttribute("title"), "editable");
});

Deno.test("a value that is its attribute's name is written as it is", () => {
  const { root, render } = setup();
  render([h("input", { name: "name", value: "", title: "title" })]);
  const [node] = root.all("input");
  assert.equal(node!.getAttribute("name"), "name");
  assert.equal(node!.getAttribute("title"), "title");
});

Deno.test("the fake DOM stops an event where stopPropagation is called", () => {
  const doc = new FakeDocument();
  const outer = doc.createElement("div");
  const inner = doc.createElement("button");
  outer.insertBefore(inner, null);
  const heard: string[] = [];
  outer.addEventListener("click", () => heard.push("outer"));
  doc.addEventListener("click", () => heard.push("document"));
  inner.addEventListener("click", (e) => {
    heard.push("inner");
    e.stopPropagation();
  });
  inner.addEventListener("click", () => heard.push("inner, later"));
  const event = inner.click();
  assert.deepEqual(heard, ["inner", "inner, later"]);
  assert.ok(event.propagationStopped);
});

Deno.test("the fake DOM stops in every phase, and immediately when asked", () => {
  const heard = (
    stopAt: string,
    how: "stopPropagation" | "stopImmediatePropagation",
  ) => {
    const doc = new FakeDocument();
    const outer = doc.createElement("div");
    const inner = doc.createElement("button");
    outer.insertBefore(inner, null);
    const log: string[] = [];
    const listen = (
      at: FakeElement | FakeDocument,
      name: string,
      capture?: true,
    ) => {
      for (const n of [1, 2]) {
        at.addEventListener("click", (e) => {
          log.push(`${name}${n}`);
          if (`${name}${n}` === stopAt) e[how]();
        }, capture && { capture });
      }
    };
    listen(doc, "capture", true);
    listen(inner, "inner");
    listen(outer, "outer");
    listen(doc, "document");
    inner.click();
    return log.join(" ");
  };
  assert.equal(heard("capture1", "stopPropagation"), "capture1 capture2");
  assert.equal(heard("capture1", "stopImmediatePropagation"), "capture1");
  assert.equal(
    heard("outer1", "stopPropagation"),
    "capture1 capture2 inner1 inner2 outer1 outer2",
  );
  assert.equal(
    heard("document1", "stopImmediatePropagation"),
    "capture1 capture2 inner1 inner2 outer1 outer2 document1",
  );
});

Deno.test("a field that a draw creates takes the focus, with its text selected", () => {
  const { doc, root, render } = setup();
  const page = (restoring: boolean): View<Action>[] =>
    [
      h(
        "button",
        { type: "button", "aria-expanded": `${restoring}` },
        "Restore",
      ),
      restoring
        ? h("input", {
          name: "as",
          value: "Take 2",
          placeholder: "Restore as…",
          focus: "select-on-create",
        })
        : [],
    ].flat();
  render(page(false));
  root.all("button")[0]!.focus();
  render(page(true));
  const [field] = root.all("input");
  assert.equal(doc.activeElement, field);
  assert.deepEqual(field!.selection, [0, 6]);
  assert.equal(field!.getAttribute("placeholder"), "Restore as…");
  assert.equal(root.all("button")[0]!.getAttribute("aria-expanded"), "true");
  // A draw that keeps the field leaves the focus where it is.
  root.all("button")[0]!.focus();
  render(page(true));
  assert.equal(doc.activeElement, root.all("button")[0]);
});

Deno.test("focus on create without select leaves the text alone", () => {
  const { doc, root, render } = setup();
  render([h("textarea", { name: "n", value: "x", focus: "on-create" })]);
  const [field] = root.all("textarea");
  assert.equal(doc.activeElement, field);
  assert.equal(field!.selection, null);
});

const blurring = (name: string, focus?: "on-create" | "select-on-create") =>
  h("input", {
    key: name,
    name,
    value: name,
    ...(focus ? { focus } : {}),
    on: { blur: { type: "typed", text: `left ${name}` } },
  });

Deno.test("a created field wins over a new overlay's first one, with no blur between", () => {
  const { doc, root, actions, render } = setup();
  render([]);
  render([
    h(
      "div",
      { overlay: { kind: "modal", close: { type: "pressed", id: 0 } } },
      blurring("name"),
      blurring("as", "on-create"),
    ),
  ]);
  assert.equal(doc.activeElement, root.all("input")[1]);
  assert.deepEqual(actions, []);
});

Deno.test("of several created fields, the last has the focus", () => {
  const { doc, root, render } = setup();
  render([blurring("a", "on-create"), blurring("b", "on-create")]);
  assert.equal(doc.activeElement, root.all("input")[1]);
});

Deno.test("a created field takes the focus from a removed one, with no blur from its neighbour", () => {
  const { doc, root, actions, render } = setup();
  render([blurring("gone"), blurring("next")]);
  root.all("input")[0]!.focus();
  actions.length = 0;
  render([blurring("next"), blurring("as", "on-create")]);
  assert.equal(doc.activeElement, root.all("input")[1]);
  assert.deepEqual(actions, []);
});

Deno.test("a blur that draws again during a draw's focus move is safe", () => {
  const doc = new FakeDocument();
  const root = doc.createElement("main");
  let restoring = false;
  const view = () => [
    blurring("name"),
    ...(restoring ? [blurring("as", "select-on-create")] : []),
  ];
  const left: string[] = [];
  const render = renderer<Action>(root, doc, (action) => {
    if (action.type === "typed") left.push(action.text);
    render(view());
  });
  render(view());
  root.all("input")[0]!.focus();
  restoring = true;
  render(view());
  const as = root.all("input")[1]!;
  assert.equal(doc.activeElement, as);
  assert.deepEqual(as.selection, [0, 2]);
  assert.deepEqual(left, ["left name"]);
});

Deno.test("a newer draw that a blur started keeps the focus where it put it", () => {
  const doc = new FakeDocument();
  const root = doc.createElement("main");
  let step = 0;
  const dialog = h("div", {
    key: "d",
    overlay: { kind: "menu", close: { type: "pressed", id: 0 } },
  }, h("button", { type: "button" }, "OK"));
  const view = (): View<Action>[] =>
    step === 0
      ? [blurring("name")]
      : step === 1
      ? [blurring("name"), dialog, blurring("as", "on-create")]
      : [dialog, blurring("as"), blurring("other", "on-create")];
  const render = renderer<Action>(root, doc, () => {
    if (step === 1) {
      step = 2;
      render(view());
    }
  });
  render(view());
  root.all("input")[0]!.focus();
  step = 1;
  render(view());
  assert.equal(
    doc.activeElement,
    root.all("input").find((i) => i.getAttribute("name") === "other"),
  );
});

Deno.test("typing in another field gives the first one's blur, as in a browser", () => {
  const { root, actions, render } = setup();
  render([blurring("a"), blurring("b")]);
  root.all("input")[0]!.type("x");
  root.all("input")[1]!.type("y");
  assert.deepEqual(actions, [{ type: "typed", text: "left a" }]);
});

Deno.test("leaving a field gives its blur action", () => {
  const { root, actions, render } = setup();
  const field = (name: string) =>
    h("input", {
      name,
      value: "",
      on: { blur: { type: "typed", text: `left ${name}` } },
    });
  render([field("a"), field("b")]);
  const [a, b] = root.all("input");
  a!.focus();
  b!.focus();
  b!.blur();
  assert.deepEqual(actions, [
    { type: "typed", text: "left a" },
    { type: "typed", text: "left b" },
  ]);
});

Deno.test("custom properties are set, changed and removed, and nothing else", () => {
  const { root, actions, render } = setup();
  const cover = (style: { "--hue"?: string; "--cover"?: string }) =>
    h("div", { class: "cover", "aria-hidden": "true", style });
  render([cover({ "--hue": "212", "--cover": 'url("a.jpg;b")' })]);
  const [node] = root.all("div");
  assert.deepEqual([...node!.style.properties], [
    ["--hue", "212"],
    ["--cover", 'url("a.jpg;b")'],
  ]);
  assert.equal(node!.getAttribute("style"), null);
  assert.equal(node!.getAttribute("aria-hidden"), "true");
  render([cover({ "--hue": "40" })]);
  assert.deepEqual([...node!.style.properties], [["--hue", "40"]]);
  render([h("img", {
    src: "c.jpg",
    alt: "",
    on: { error: { type: "typed", text: "no cover" } },
  })]);
  root.all("img")[0]!.fire("error");
  assert.deepEqual(actions, [{ type: "typed", text: "no cover" }]);
});

Deno.test("a style leaves an equal value alone, and removes what is left out", () => {
  const { root, render } = setup();
  render([h("svg", { viewBox: "0 0 1 1", style: { "--hue": " 212 " } })]);
  const [node] = root.all("svg");
  assert.equal(node!.style.getPropertyValue("--hue"), "212");
  render([h("svg", { viewBox: "0 0 1 1", style: { "--hue": " 212 " } })]);
  assert.equal(node!.style.writes, 1);
  render([h("svg", { viewBox: "0 0 1 1" })]);
  assert.deepEqual([...node!.style.properties], []);
});

Deno.test("a style that the browser refuses, or that is no custom property, throws", () => {
  const { render } = setup();
  assert.throws(
    () => render([h("div", { style: { "--x": "a;b" } })]),
    /refused --x/,
  );
  assert.throws(
    () => render([h("div", { style: { "--x": "red !important" } })]),
    /refused --x/,
  );
  render([h("div", { style: { "--x": '"a\\"b;"' } })]);
  const style = { color: "red" };
  assert.throws(() => render([h("div", { style })]), /color is not a custom/);
});

Deno.test("a data attribute reaches the node", () => {
  const { root, render } = setup();
  render([h("div", { "data-state": "open" })]);
  assert.equal(root.all("div")[0]!.getAttribute("data-state"), "open");
});

Deno.test("a key in a keymap is drawn as kbd", () => {
  const { root, render } = setup();
  render([h("p", {}, h("kbd", {}, "Space"), " plays")]);
  assert.equal(root.all("kbd")[0]!.text, "Space");
});

Deno.test("an icon is SVG, and the tags beside it are like the root", () => {
  const { doc } = setup();
  const root = doc.createElementNS("urn:root", "main");
  renderer<Action>(root, doc, () => {})([
    h("svg", {}, h("use", { href: "#play" })),
    h("button", { type: "button" }),
  ]);
  const namespace = (tag: string) => root.all(tag)[0]!.namespaceURI;
  assert.equal(namespace("svg"), "http://www.w3.org/2000/svg");
  assert.equal(namespace("use"), "http://www.w3.org/2000/svg");
  assert.equal(namespace("button"), "urn:root");
  assert.equal(root.all("use")[0]!.getAttribute("href"), "#play");
});

Deno.test("a link to another site is written with rel and referrerpolicy", () => {
  const { root, render } = setup();
  render([h("a", {
    href: "https://example.org/",
    target: "_blank",
    rel: "noopener noreferrer",
    referrerpolicy: "no-referrer",
  }, "site")]);
  const a = root.all("a")[0]!;
  assert.equal(a.getAttribute("rel"), "noopener noreferrer");
  assert.equal(a.getAttribute("referrerpolicy"), "no-referrer");
});

Deno.test("a draw that throws part way is set right by the next draw", () => {
  const { root, render } = setup();
  render([h("ul", {}, h("li", { key: 1 }, "a"), h("li", { key: 2 }, "b"))]);
  // A view in a shape the reconciler doesn't know, such as from another version.
  const odd = { tag: "li", key: 3, attrs: {}, on: {} } as unknown as View<
    Action
  >;
  assert.throws(() => render([h("ul", {}, h("li", { key: 2 }, "B"), odd)]));
  render([h("ul", { class: "x" }, h("li", { key: 1 }, "a"))]);
  assert.equal(root.all("ul").length, 1);
  assert.deepEqual(root.all("li").map((li) => li.text), ["a"]);
  assert.equal(root.all("ul")[0]!.getAttribute("class"), "x");
});

Deno.test("attributes written before one threw are removed by the next draw", () => {
  const { root, render } = setup();
  render([h("p", { id: "a" })]);
  const p = root.all("p")[0]!;
  const set = p.setAttribute.bind(p);
  p.setAttribute = (name, value) => {
    if (name === "data-c") throw new Error("refused");
    set(name, value);
  };
  assert.throws(() => render([h("p", { id: "a", class: "b", "data-c": "c" })]));
  p.setAttribute = set;
  render([h("p", { id: "a" })]);
  assert.equal(p.getAttribute("class"), null);
  assert.equal(p.getAttribute("id"), "a");
});

Deno.test("a rect is SVG, and svg keeps its viewBox", () => {
  const { root, render } = setup();
  render([h(
    "svg",
    { viewBox: "0 0 29 29" },
    h("rect", { x: "3", y: "4", width: "1", height: "1", fill: "black" }),
  )]);
  const rect = root.all("rect")[0]!;
  assert.equal(rect.namespaceURI, "http://www.w3.org/2000/svg");
  assert.equal(rect.getAttribute("width"), "1");
  assert.equal(rect.getAttribute("fill"), "black");
  assert.equal(root.all("svg")[0]!.getAttribute("viewBox"), "0 0 29 29");
});

Deno.test("an aria state that is false is written out", () => {
  const { root, render } = setup();
  render([h("button", { type: "button", "aria-pressed": "false" })]);
  assert.equal(root.all("button")[0]!.getAttribute("aria-pressed"), "false");
});

Deno.test("aria-current is drawn on a link and a button, and removed when left out", () => {
  const { root, render } = setup();
  render([
    h("a", { href: "/playlists/1", "aria-current": "page" }),
    h("button", { type: "button", "aria-current": "true" }),
  ]);
  assert.equal(root.all("a")[0]!.getAttribute("aria-current"), "page");
  assert.equal(root.all("button")[0]!.getAttribute("aria-current"), "true");
  render([h("a", { href: "/playlists/1" }), h("button", { type: "button" })]);
  assert.equal(root.all("a")[0]!.getAttribute("aria-current"), null);
  assert.equal(root.all("button")[0]!.getAttribute("aria-current"), null);
});

const item = (key: string): View<Action> =>
  h(
    "article",
    { key },
    h("p", {}, key),
    h("textarea", { name: key, value: "" }),
  );

/** Draws the items, focuses the field of `focused`, then draws `then`. */
function removeFocused(items: string, focused: string, then: View<Action>[]) {
  const { doc, root, render } = setup();
  render([...items].map(item));
  root.all("textarea").find((n) => n.name === focused)!.type("x");
  render(then);
  return doc.activeElement as { name?: string; text?: string } | null;
}

Deno.test("a removed field gives the focus to the next one", () => {
  const focused = removeFocused("abc", "b", [item("a"), item("c")]);
  assert.equal(focused?.name, "c");
});

Deno.test("the last field removed gives the focus to the one before", () => {
  const focused = removeFocused("abc", "c", [item("a"), item("b")]);
  assert.equal(focused?.name, "b");
});

Deno.test("with no field left beside it, the focus goes one level up", () => {
  const after = h("button", { type: "button", key: "after" }, "after");
  const { doc, root, render } = setup();
  render([
    h("section", { key: "s" }, h("ul", {}, h("li", {}, item("a")))),
    after,
  ]);
  root.all("textarea")[0]!.type("x");
  render([h("section", { key: "s" }, h("ul", {})), after]);
  assert.equal(doc.activeElement, root.all("button")[0]);
});

Deno.test("a disabled button can't take the focus, and nothing focusable leaves none", () => {
  const { doc, root, render } = setup();
  const button = (disabled: "enabled" | "disabled") =>
    h("button", { type: "button", key: "b", disabled }, "send");
  render([item("a"), button("disabled")]);
  root.all("textarea")[0]!.type("x");
  render([button("disabled")]);
  assert.equal(doc.activeElement, null);
  render([item("a"), button("enabled")]);
  root.all("textarea")[0]!.type("x");
  render([button("enabled")]);
  assert.equal(doc.activeElement, root.all("button")[0]);
});

Deno.test("a value from the state replaces what is in the field", () => {
  const { root, render } = setup();
  render([field("a", "one")]);
  render([field("a", "two")]);
  assert.equal(root.all("textarea")[0]!.value, "two");
});

Deno.test("an option with an empty value has it from the first draw", () => {
  const { root, render } = setup();
  render([h("datalist", {}, h("option", { value: "" }, "None"))]);
  assert.equal(root.all("option")[0]!.value, "");
});

Deno.test("one listener per event type, using the latest view", () => {
  const { root, actions, render } = setup();
  const button = (id: number) =>
    h("button", { type: "button", on: { click: { type: "pressed", id } } });
  render([button(1)]);
  render([button(2)]);
  const [node] = root.all("button");
  assert.equal(node!.listeners.length, 1);
  node!.fire("click");
  render([h("button", { type: "button" })]);
  node!.fire("click");
  assert.deepEqual(actions, [{ type: "pressed", id: 2 }]);
});

Deno.test("a function turns the event into an action, or into nothing", () => {
  const { root, actions, render } = setup();
  render([h("textarea", {
    name: "a",
    value: "",
    on: {
      input: (e) => ({ type: "typed", text: e.currentTarget.value }),
      keydown: () => null,
    },
  })]);
  const [node] = root.all("textarea");
  node!.type("hi");
  node!.fire("keydown");
  assert.deepEqual(actions, [{ type: "typed", text: "hi" }]);
});

Deno.test("a search field's clear button gives the field's action", () => {
  const { root, actions, render } = setup();
  render([h("input", {
    type: "search",
    name: "narrow",
    value: "abba",
    on: { input: (e) => ({ type: "typed", text: e.currentTarget.value }) },
  })]);
  const [node] = root.all("input");
  assert.equal(node!.getAttribute("type"), "search");
  node!.type("");
  assert.deepEqual(actions, [{ type: "typed", text: "" }]);
});

Deno.test("inputmode and maxlength are drawn on a text field, and removed when left out", () => {
  const { root, render } = setup();
  render([
    h("input", { name: "bpm", value: "", inputmode: "decimal", maxlength: 3 }),
  ]);
  const [node] = root.all("input");
  assert.equal(node!.getAttribute("inputmode"), "decimal");
  assert.equal(node!.getAttribute("maxlength"), "3");
  render([h("input", { name: "bpm", value: "" })]);
  assert.equal(node!.getAttribute("inputmode"), null);
  assert.equal(node!.getAttribute("maxlength"), null);
});

Deno.test("a form submits by its action, and never loads a page", () => {
  const { doc, root, actions, render } = setup();
  const form = (submit: Action | null) =>
    h(
      "form",
      { on: { submit: () => submit } },
      h("input", { name: "user", value: "", required: "required" }),
      h("button", { type: "submit" }, "Save"),
    );
  render([form({ type: "pressed", id: 1 })]);
  const [node] = root.all("form");
  assert.ok(doc.dispatch(node!, "submit").defaultPrevented);
  render([form(null)]);
  assert.ok(doc.dispatch(node!, "submit").defaultPrevented);
  assert.deepEqual(actions, [{ type: "pressed", id: 1 }]);
});

Deno.test("a file field tells its choice, and a new key clears it", () => {
  const { root, actions, render } = setup();
  const picker = (key: number) =>
    h("input", {
      key,
      type: "file",
      name: "cookies",
      accept: ".txt",
      on: {
        change: (e) => ({
          type: "chose",
          files: [...e.currentTarget.files ?? []],
        }),
      },
    });
  render([picker(1)]);
  const [first] = root.all("input");
  first!.fire("change", { currentTarget: { files: [] } });
  render([picker(1)]);
  assert.equal(root.all("input")[0], first);
  render([picker(2)]);
  assert.notEqual(root.all("input")[0], first);
  assert.equal(first!.valueWrites, 0);
  assert.deepEqual(actions, [{ type: "chose", files: [] }]);
});

Deno.test("a text field that becomes a file field is cleared, not written", () => {
  const { root, render } = setup();
  render([h("input", { type: "text", name: "f", value: "https://x" })]);
  render([h("input", { type: "file", name: "f" })]);
  const [node] = root.all("input");
  assert.equal(node!.value, "");
  assert.equal(node!.getAttribute("type"), "file");
});

Deno.test("a form behind a modal loads no page and gives no action", () => {
  const { doc, root, actions, render } = setup();
  render([
    h("form", { on: { submit: { type: "pressed", id: 1 } } }),
    h(
      "div",
      { overlay: { kind: "modal", close: { type: "pressed", id: 2 } } },
      h("button", { type: "button" }),
    ),
  ]);
  const [form] = root.all("form");
  assert.ok(doc.dispatch(form!, "submit").defaultPrevented);
  assert.deepEqual(actions, []);
});

Deno.test("details open and close from the state, and tell when toggled", () => {
  const { root, actions, render } = setup();
  const details = (open: "open" | "closed") =>
    h("details", {
      open,
      on: {
        toggle: (e) => ({ type: "typed", text: String(e.currentTarget.open) }),
      },
    }, h("summary", {}, "More"));
  render([details("open")]);
  const [node] = root.all("details");
  assert.equal(node!.getAttribute("open"), "open");
  render([details("closed")]);
  assert.equal(node!.getAttribute("open"), null);
  node!.fire("toggle", { currentTarget: { open: true } });
  assert.deepEqual(actions, [{ type: "typed", text: "true" }]);
});

// Checked by `deno check`: each line stops compiling if the types get looser.
export function typedPerTag(): void {
  // @ts-expect-error a paragraph has no value
  h("p", { value: "x" });
  // @ts-expect-error a button has no input event
  h("button", { type: "button", on: { input: { type: "pressed", id: 1 } } });
  // @ts-expect-error not one of the actions
  h("button", { type: "button", on: { click: { type: "other" } } });
  // @ts-expect-error a data attribute is a string
  h("p", { "data-count": 1 });
  // @ts-expect-error a use draws something
  h("use", {});
  // @ts-expect-error an aria state is text, or false would remove it
  h("button", { type: "button", "aria-pressed": false });
  // @ts-expect-error only a button is pressed
  h("div", { "aria-pressed": "true" });
  h("a", { href: "/", "aria-current": "location" });
  // @ts-expect-error aria-current takes the words a page names, or is left out
  h("a", { href: "/", "aria-current": "false" });
  // @ts-expect-error only a link or a button is current
  h("span", { "aria-current": "page" });
  // @ts-expect-error a rect has a place and a size
  h("rect", { x: "0", y: "0" });
  // @ts-expect-error a rect's values are text
  h("rect", { x: 0, y: "0", width: "1", height: "1" });
  // @ts-expect-error not a tag in use
  h("blink", {});
  // @ts-expect-error a link tells the other site nothing, or rel is left out
  h("a", { href: "https://example.org/", rel: "noopener" });
  // @ts-expect-error a link sends no referrer, or referrerpolicy is left out
  h("a", { href: "https://example.org/", referrerpolicy: "origin" });
  // MDMA's form: a text field the browser checks, a file field and a submit button.
  h(
    "form",
    { on: { submit: { type: "pressed", id: 0 } } },
    h("input", {
      type: "text",
      name: "user",
      value: "",
      required: "required",
      pattern: "[a-z]+",
      title: "Lower case letters",
      spellcheck: "false",
      autocomplete: "username",
    }),
    h("input", {
      type: "password",
      name: "pw",
      value: "",
      autocomplete: "current-password",
    }),
    h("input", {
      type: "file",
      name: "music",
      accept: ".flac",
      multiple: "multiple",
    }),
    h("button", { type: "submit" }, "Save"),
  );
  // @ts-expect-error a form without a submit action would load a page
  h("form", {});
  // @ts-expect-error a file field has no value
  h("input", { type: "file", name: "f", value: "" });
  // @ts-expect-error a text field has a value
  h("input", { type: "text", name: "t" });
  // @ts-expect-error an attribute that is on or off takes words, not booleans
  h("button", { type: "button", disabled: true });
  // @ts-expect-error each attribute has its own words
  h("input", { name: "t", value: "", readonly: "disabled" });
  // @ts-expect-error inputmode takes the words a page uses
  h("input", { name: "t", value: "", inputmode: "tel" });
  // @ts-expect-error maxlength is a number
  h("input", { name: "t", value: "", maxlength: "3" });
  // MDMA's file field, off while a batch uploads.
  h("input", {
    type: "file",
    name: "tracks",
    multiple: "multiple",
    accept: "audio/*",
    disabled: "disabled",
  });
  h("input", {
    name: "t",
    value: "",
    disabled: "enabled",
    required: "optional",
  });
  // @ts-expect-error only a field or a button takes the focus when created
  h("div", { focus: "on-create" });
  // @ts-expect-error only a tag that gives pointer events captures the pointer
  h("p", { capture: "pointer" });
  h("details", {
    open: "open",
    // @ts-expect-error a details gives no pointer events
    on: { pointerdown: { type: "pressed", id: 1 } },
  });
  // @ts-expect-error a paragraph gives no events, so its `on` takes no key
  h("p", { on: { click: { type: "pressed", id: 1 } } });
  // @ts-expect-error a link gives no events either
  h("a", { href: "/", on: { click: () => null } });
  // A tag that gives no events can still leave `on` out, or give it as undefined.
  h("p", {});
  h("p", { on: undefined });
  // @ts-expect-error nor an empty one
  h("p", { on: {} });
  // A list hears a gesture's pointer events, but no click.
  h("ul", { on: { pointerdown: { type: "pressed", id: 1 } } });
  // @ts-expect-error a list gives no click
  h("ol", { on: { click: { type: "pressed", id: 1 } } });
  // A pointer handler reads the pointer and its own node.
  h("span", {
    capture: "pointer",
    on: {
      pointermove: (e) => ({
        type: "pressed",
        id: e.pointerId + e.clientX + e.currentTarget.getBoundingClientRect().x,
      }),
    },
  });
  // @ts-expect-error a file field has no placeholder
  h("input", { type: "file", name: "f", placeholder: "x" });
  // @ts-expect-error a style gives custom properties only, for the page's CSS to read
  h("div", { style: { color: "red" } });
  // @ts-expect-error spellcheck is text, since a missing one means on
  h("input", { name: "t", value: "", spellcheck: false });
  // Text in another voice, hidden from a screen reader when it only adorns.
  h(
    "p",
    {},
    h("i", {}, "Now playing"),
    h("span", { "aria-hidden": "true" }, "·"),
  );
  // @ts-expect-error a row's tabindex is 0 or -1, never a positive order
  h("li", { tabindex: "1" });
  // A description list.
  h("dl", { class: "kv" }, h("dt", {}, "Node"), h("dd", {}, "mdma-stage2"));
  // A list in divs, with fine print.
  h(
    "div",
    { role: "list", "aria-label": "Packages" },
    h(
      "div",
      { role: "listitem" },
      h("b", {}, "mdma-console"),
      h("small", {}, "0.67.1 → 0.68.0"),
    ),
  );
  // @ts-expect-error not a role in use
  h("div", { role: "listbox" });
  // The tags that markdown needs.
  h("blockquote", {}, h("h3", {}, h("em", {}, "a")), h("h4", {}), h("h5", {}));
  h("ol", {}, h("li", {}, h("strong", {}, "b"), h("h6", {}), h("hr", {})));
  h("pre", {}, h("code", {}, "c"));
  // Every element can be watched, with an action of the page's own.
  h("ul", {
    watch: { resized: ({ width }) => ({ type: "pressed", id: width }) },
  });
  // @ts-expect-error not one of the actions
  h("p", { watch: { shown: { type: "other" } } });
  // The browser's own DOM fits the Host types.
  renderer<Action>(document.body, document, () => {});
}

Deno.test("the same views draw again after a newer draw, nested in a blur", () => {
  const doc = new FakeDocument();
  const root = doc.createElement("main");
  const page = (text: string, when: number): View<Action>[] => [
    h("input", { name: "a", value: "", on: { blur: { type: "typed", text } } }),
    h("input", { name: "b", value: "", focus: { when } }),
    h("p", {}, text),
  ];
  const newer = page("2", 1);
  // A synchronous host: the blur's action draws at once, inside the draw.
  const render = renderer<Action>(root, doc, () => render(newer));
  render(page("0", 0));
  root.all("input")[0]!.focus();
  const views = page("1", 1);
  render(views);
  assert.equal(root.all("p")[0]!.text, "2");
  render(views);
  assert.equal(root.all("p")[0]!.text, "1", "not taken for the last draw");
});
