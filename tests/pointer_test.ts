import assert from "node:assert/strict";
import { renderer } from "../src/reconcile.ts";
import { type View, viewsOf } from "../src/view.ts";
import { FakeDocument, type FakeElement, type PointerType } from "./dom.ts";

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
  // A pointer that is not down can't be captured.
  assert.throws(
    () => li!.fire("pointerdown", { pointerId: 99 }),
    /NotFoundError/,
  );
  assert.deepEqual(actions, [began("li")]);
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

// The swipe of README.md, with its state and update.
type Track = { id: string; title: string };
interface S {
  tracks: Track[];
  swipe: { id: string; pointerId: number; startX: number; dx: number } | null;
  swiped: boolean;
  open: string | null;
}

const track = (s: S, t: Track): View<Action> =>
  h("li", {
    key: t.id,
    class: "track",
    capture: "pointer",
    style: { "--swipe-dx": `${s.swipe?.id === t.id ? s.swipe.dx : 0}px` },
    on: {
      pointerdown: ({ pointerType, pointerId, clientX }) =>
        pointerType === "touch"
          ? { type: "swipeBegan", id: t.id, pointerId, x: clientX }
          : s.swiped
          ? { type: "pressed" }
          : null,
      // A mouse gives nothing, so its moves draw nothing.
      pointermove: ({ pointerType, pointerId, clientX }) =>
        pointerType === "touch"
          ? { type: "swipeMoved", pointerId, x: clientX }
          : null,
      pointerup: (e) =>
        e.pointerType === "touch"
          ? {
            type: "swipeEnded",
            pointerId: e.pointerId,
            width: e.currentTarget.getBoundingClientRect().width,
          }
          : null,
      pointercancel: ({ pointerId }) => ({ type: "swipeDropped", pointerId }),
      click: { type: "opened", id: t.id },
    },
  }, t.title);

function update(s: S, a: Action): S {
  if (a.type === "opened") return s.swiped ? s : { ...s, open: a.id };
  if (a.type === "pressed") return { ...s, swiped: false };
  if (a.type === "swipeBegan") {
    const { id, pointerId, x } = a;
    const swipe = { id, pointerId, startX: x, dx: 0 };
    return s.swipe ? s : { ...s, swiped: false, swipe };
  }
  // Only the finger that began the swipe moves it.
  const { swipe } = s;
  if (swipe?.pointerId !== a.pointerId) return s;
  switch (a.type) {
    case "swipeMoved":
      return { ...s, swipe: { ...swipe, dx: Math.min(0, a.x - swipe.startX) } };
    case "swipeEnded": {
      const gone = -swipe.dx > a.width / 3;
      const tracks = s.tracks.filter((t) => !gone || t.id !== swipe.id);
      return { ...s, tracks, swipe: null, swiped: -swipe.dx > 10 };
    }
    case "swipeDropped":
      return { ...s, swipe: null };
  }
}

function swiping() {
  const doc = new FakeDocument();
  const root = doc.createElement("ul");
  let state: S = {
    tracks: [{ id: "a", title: "A" }, { id: "b", title: "B" }],
    swipe: null,
    swiped: false,
    open: null,
  };
  const draw = renderer<Action>(root, doc, (action) => {
    state = update(state, action);
    draw(state.tracks.map((t) => track(state, t)));
  });
  draw(state.tracks.map((t) => track(state, t)));
  const row = (id: string) =>
    root.all("li").find((li) => li.text === id.toUpperCase())!;
  for (const li of root.all("li")) {
    li.rect = { x: 0, y: 0, width: 300, height: 40 };
  }
  const touch = (
    li: FakeElement,
    type: PointerType,
    clientX: number,
    pointerId = 1,
  ) => li.pointer(type, { clientX, pointerId, pointerType: "touch" });
  return { root, row, touch, state: () => state };
}

Deno.test("a swipe follows the finger, removes the row past a third, or snaps back", () => {
  const { root, row, touch, state } = swiping();
  const a = row("a");
  touch(a, "pointerdown", 250);
  touch(row("b"), "pointermove", 200);
  assert.equal(a.style.getPropertyValue("--swipe-dx"), "-50px");
  touch(a, "pointerup", 200);
  assert.equal(
    a.style.getPropertyValue("--swipe-dx"),
    "0px",
    "short: it snaps back",
  );
  touch(a, "pointerdown", 250);
  touch(a, "pointermove", 120);
  touch(a, "pointerup", 120);
  assert.deepEqual(root.all("li").map((li) => li.text), ["B"]);
  assert.equal(state().swipe, null);
});

Deno.test("a cancelled swipe is dropped, and the click after a swipe is ignored", () => {
  const { row, touch, state } = swiping();
  const a = row("a");
  touch(a, "pointerdown", 250);
  touch(a, "pointermove", 230);
  touch(a, "pointercancel", 230);
  assert.equal(a.style.getPropertyValue("--swipe-dx"), "0px");
  touch(a, "pointerdown", 250);
  touch(a, "pointermove", 220);
  touch(a, "pointerup", 220);
  a.click();
  assert.equal(state().open, null, "the click after a swipe");
  touch(a, "pointerdown", 250);
  touch(a, "pointermove", 244);
  touch(a, "pointerup", 244);
  a.click();
  assert.equal(state().open, "a", "a tap that drifts a few pixels opens");
});

Deno.test("a mouse doesn't swipe, and its click after a swipe opens", () => {
  const { row, touch, state } = swiping();
  const a = row("a");
  a.pointer("pointerdown", { clientX: 250 });
  a.pointer("pointermove", { clientX: 100 });
  assert.equal(a.captured, null);
  a.pointer("pointerup", { clientX: 100 });
  assert.equal(state().tracks.length, 2);
  touch(a, "pointerdown", 250);
  touch(a, "pointermove", 200);
  touch(a, "pointerup", 200);
  a.pointer("pointerdown", { pointerId: 2 });
  a.pointer("pointerup", { pointerId: 2 });
  a.click();
  assert.equal(state().open, "a");
});

Deno.test("a second finger neither starts, moves nor ends the swipe", () => {
  const { row, touch, state } = swiping();
  const [a, b] = [row("a"), row("b")];
  touch(a, "pointerdown", 250);
  touch(b, "pointerdown", 250, 2);
  touch(b, "pointermove", 100, 2);
  touch(b, "pointerup", 100, 2);
  assert.deepEqual(state().swipe, {
    id: "a",
    pointerId: 1,
    startX: 250,
    dx: 0,
  });
  touch(a, "pointermove", 240);
  touch(a, "pointerup", 240);
  assert.equal(state().tracks.length, 2);
  assert.equal(state().swipe, null);
});
