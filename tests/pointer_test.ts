import assert from "node:assert/strict";
import { renderer } from "../src/reconcile.ts";
import { viewsOf } from "../src/view.ts";
import { FakeDocument } from "./dom.ts";

type Action =
  | { type: "pressed" }
  | { type: "swipeBegan"; id: string; pointerId: number; x: number }
  | { type: "swipeMoved"; pointerId: number; x: number }
  | { type: "swipeEnded"; pointerId: number; width: number }
  | { type: "swipeDropped"; pointerId: number }
  | { type: "opened"; id: string };
const h = viewsOf<Action>();

function setup() {
  const doc = new FakeDocument();
  const root = doc.createElement("main");
  const actions: Action[] = [];
  const render = renderer<Action>(root, doc, (action) => actions.push(action));
  return { doc, root, actions, render };
}

const began = (id: string, x = 0): Action => ({
  type: "swipeBegan",
  id,
  pointerId: 1,
  x,
});

Deno.test("a handler reads the pointer and its own node's rect", () => {
  const { root, actions, render } = setup();
  render([h("div", {
    on: {
      pointerdown: (e) => ({
        type: "swipeBegan",
        id: e.pointerType,
        pointerId: e.pointerId,
        x: e.clientX - e.currentTarget.getBoundingClientRect().left,
      }),
      pointerup: (e) => ({
        type: "swipeEnded",
        pointerId: e.pointerId,
        width: e.currentTarget.getBoundingClientRect().width + e.clientY,
      }),
    },
  }, h("span", {}, "row"))]);
  const [div] = root.all("div");
  div!.rect = { x: 100, y: 0, width: 300, height: 40 };
  root.all("span")[0]!.pointer("pointerdown", {
    clientX: 130,
    pointerId: 3,
    pointerType: "pen",
  });
  div!.pointer("pointerup", { clientY: 5, pointerId: 3 });
  assert.deepEqual(actions, [
    { type: "swipeBegan", id: "pen", pointerId: 3, x: 30 },
    { type: "swipeEnded", pointerId: 3, width: 305 },
  ]);
  assert.equal(div!.captured, null, "nothing asked for capture");
});

Deno.test("a pointerdown captures only on capture: pointer, and with an action", () => {
  const { root, actions, render } = setup();
  render([
    h("li", {
      key: "row",
      capture: "pointer",
      on: {
        pointerdown: (e) => e.pointerType === "touch" ? began("row") : null,
        pointermove: began("moved"),
      },
    }, h("span", {}, "row")),
    h("li", { key: "plain", on: { pointerdown: began("plain") } }),
    h("span", { capture: "pointer", on: { pointerdown: began("span") } }),
    h("button", {
      type: "button",
      capture: "pointer",
      on: { pointerdown: began("button") },
    }),
  ]);
  const [row, plain] = root.all("li");
  const [inner, span] = root.all("span");
  const [button] = root.all("button");

  inner!.pointer("pointerdown", { pointerId: 7 });
  assert.equal(
    row!.captured,
    null,
    "a handler that gives null captures nothing",
  );
  inner!.pointer("pointerup", { pointerId: 7 });

  inner!.pointer("pointerdown", { pointerId: 8, pointerType: "touch" });
  assert.equal(row!.captured, 8, "the element with capture, not the target");
  plain!.pointer("pointermove", { pointerId: 8, pointerType: "touch" });
  assert.deepEqual(actions.slice(-2), [began("row"), began("moved")]);
  inner!.pointer("pointerup", { pointerId: 8 });
  assert.equal(row!.captured, null);

  plain!.pointer("pointerdown", { pointerId: 9 });
  span!.pointer("pointerdown", { pointerId: 10 });
  button!.pointer("pointerdown", { pointerId: 11 });
  assert.deepEqual(
    [plain!.captured, span!.captured, button!.captured],
    [null, 10, 11],
  );
});

// A row that acts on a move only past 10px to the left, with a button in it.
function slopRow() {
  const { root, actions, render } = setup();
  render([h(
    "li",
    {
      capture: "pointer",
      on: {
        pointerdown: () => null,
        pointermove: ({ pointerId, clientX: x }) =>
          x < -10 ? { type: "swipeMoved", pointerId, x } : null,
      },
    },
    h("button", { type: "button", on: { click: { type: "opened", id: "b" } } }),
  )]);
  const [row] = root.all("li");
  const [button] = root.all("button");
  // Counts the row's captures, as the browser would take them.
  const captures: number[] = [];
  const capture = row!.setPointerCapture.bind(row);
  row!.setPointerCapture = (id) => (captures.push(id), capture(id));
  return { row: row!, button: button!, actions, captures };
}

Deno.test("a tap on a button in a row that captures on the move clicks it", () => {
  for (const pointerType of ["mouse", "touch"]) {
    const { row, button, actions, captures } = slopRow();
    button.pointer("pointerdown", { pointerType });
    button.pointer("pointermove", { clientX: -4, pointerType });
    assert.equal(row.captured, null, pointerType);
    assert.equal(
      button.captured,
      pointerType === "touch" ? 1 : null,
      "a touch stays where it began",
    );
    button.pointer("pointerup", { clientX: -4, pointerType });
    button.click();
    assert.deepEqual(actions, [{ type: "opened", id: "b" }], pointerType);
    assert.deepEqual(captures, [], pointerType);
  }
});

Deno.test("a move that acts captures on the row, once", () => {
  for (const pointerType of ["mouse", "touch"]) {
    const { row, button, actions, captures } = slopRow();
    button.pointer("pointerdown", { pointerType });
    for (const clientX of [-4, -20, -30]) {
      button.pointer("pointermove", { clientX, pointerType });
    }
    assert.equal(row.captured, 1, pointerType);
    assert.equal(button.captured, null, "taken from the button");
    assert.deepEqual(captures, [1], "not captured again");
    assert.deepEqual(actions.map((a) => a.type), ["swipeMoved", "swipeMoved"]);
    button.pointer("pointerup", { clientX: -30, pointerType });
    assert.equal(row.captured, null);
  }
});

Deno.test("a pointer captured on its pointerdown isn't captured on its moves", () => {
  const { root, render } = setup();
  render([h("li", {
    capture: "pointer",
    on: { pointerdown: began("li"), pointermove: began("moved") },
  })]);
  const [li] = root.all("li");
  const captures: number[] = [];
  const capture = li!.setPointerCapture.bind(li);
  li!.setPointerCapture = (id) => (captures.push(id), capture(id));
  li!.pointer("pointerdown", { pointerId: 4 });
  li!.pointer("pointermove", { pointerId: 4 });
  li!.pointer("pointermove", { pointerId: 4 });
  assert.equal(li!.captured, 4);
  assert.deepEqual(captures, [4]);
});

Deno.test("as in a browser, a touch is captured by the element it begins on", () => {
  const { root, actions, render } = setup();
  render([
    h("div", { on: { pointermove: began("div") } }, h("span", {}, "a")),
    h("p", {}, "b"),
  ]);
  const [span] = root.all("span");
  span!.pointer("pointerdown", { pointerType: "touch" });
  assert.equal(span!.captured, 1);
  root.all("p")[0]!.pointer("pointermove", { pointerType: "touch" });
  assert.deepEqual(actions, [began("div")]);
});

Deno.test("a captured pointer that is up or cancelled gives lostpointercapture", () => {
  const { root, actions, render } = setup();
  const on = {
    pointerdown: began("a"),
    lostpointercapture: { type: "swipeDropped", pointerId: 1 },
  } as const;
  render([
    h("div", { key: "captures", capture: "pointer", on }),
    h("div", { key: "plain", on }),
  ]);
  const [div, plain] = root.all("div");
  for (const end of ["pointerup", "pointercancel"] as const) {
    actions.length = 0;
    div!.pointer("pointerdown");
    div!.pointer(end);
    assert.deepEqual(actions, [began("a"), on.lostpointercapture], end);
  }
  actions.length = 0;
  plain!.pointer("pointerdown");
  plain!.pointer("pointerup");
  assert.deepEqual(actions, [began("a")], "no capture, so none lost");
});

Deno.test("capture comes before the action, which may take the node away", () => {
  const doc = new FakeDocument();
  const root = doc.createElement("main");
  const lost: unknown[] = [];
  doc.addEventListener("lostpointercapture", (e) => lost.push(e.target));
  const draw = renderer<Action>(root, doc, () => draw([h("p", {}, "gone")]));
  draw([h("li", { capture: "pointer", on: { pointerdown: began("li") } })]);
  const [li] = root.all("li");
  li!.pointer("pointerdown");
  assert.deepEqual(
    lost,
    [null],
    "released when the node left, to the document",
  );
  assert.throws(() => li!.setPointerCapture(1), /InvalidStateError/);
  const [p] = root.all("p");
  assert.equal(p!.pointer("pointermove").target, p, "the element under it");
});

Deno.test("a capture that throws still gives the action, and the error", () => {
  const { root, actions, render } = setup();
  render([h("li", { capture: "pointer", on: { pointerdown: began("li") } })]);
  const [li] = root.all("li");
  // An element out of the document can't capture.
  root.removeChild(li!);
  assert.throws(
    () => li!.fire("pointerdown", { pointerId: 1, buttons: 1 }),
    /InvalidStateError/,
  );
  assert.deepEqual(actions, [began("li")]);
});

Deno.test("a hovering pointer's move that acts captures nothing", () => {
  const { root, actions, render } = setup();
  render([h("li", { capture: "pointer", on: { pointermove: began("li") } })]);
  const [li] = root.all("li");
  const captures: number[] = [];
  const capture = li!.setPointerCapture.bind(li);
  li!.setPointerCapture = (id) => (captures.push(id), capture(id));
  li!.pointer("pointermove");
  li!.pointer("pointermove", { pointerType: "pen", pointerId: 2 });
  assert.deepEqual(actions, [began("li"), began("li")]);
  assert.deepEqual(captures, [], "not asked");
  li!.setPointerCapture(3);
  assert.equal(
    li!.captured,
    null,
    "as in a browser, no pointer down, no capture",
  );
});

Deno.test("a capture taken from another element gives it lostpointercapture", () => {
  const { root, actions, render } = setup();
  const lost = { type: "swipeDropped", pointerId: 1 } as const;
  render([h("li", {
    capture: "pointer",
    on: {
      pointermove: ({ clientX: x }) =>
        x < -10 ? { type: "swipeMoved", pointerId: 1, x } : null,
      lostpointercapture: lost,
    },
  }, h("button", { type: "button" }))]);
  const [li] = root.all("li");
  const [button] = root.all("button");
  const targets: unknown[] = [];
  root.addEventListener("lostpointercapture", (e) => targets.push(e.target));
  button!.pointer("pointerdown", { pointerType: "touch" });
  button!.pointer("pointermove", { clientX: -20, pointerType: "touch" });
  assert.deepEqual(targets, [button], "the button's, bubbling");
  assert.deepEqual(actions, [lost, {
    type: "swipeMoved",
    pointerId: 1,
    x: -20,
  }]);
  assert.equal(li!.captured, 1);
});

Deno.test("an element behind a modal neither acts nor captures", () => {
  const { root, actions, render } = setup();
  render([
    h("li", { capture: "pointer", on: { pointerdown: began("li") } }),
    h("div", { overlay: { kind: "modal", close: { type: "pressed" } } }),
  ]);
  const [li] = root.all("li");
  li!.pointer("pointerdown");
  assert.equal(li!.captured, null);
  assert.deepEqual(actions, []);
});
