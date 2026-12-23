import assert from "node:assert/strict";
import { renderer } from "../src/reconcile.ts";
import { type View, viewsOf } from "../src/view.ts";
import { FakeDocument, type FakeElement } from "./dom.ts";

type Action =
  | { type: "swipeBegan"; id: string; x: number }
  | { type: "swipeMoved"; x: number }
  | { type: "swipeEnded"; width: number }
  | { type: "swipeDropped" }
  | { type: "opened"; id: string };
const h = viewsOf<Action>();

function setup() {
  const doc = new FakeDocument();
  const root = doc.createElement("main");
  const actions: Action[] = [];
  const render = renderer<Action>(root, doc, (action) => actions.push(action));
  return { doc, root, actions, render };
}

Deno.test("a handler reads the pointer and its own node's rect", () => {
  const { root, actions, render } = setup();
  render([h("div", {
    on: {
      pointerdown: (e) => ({
        type: "swipeBegan",
        id: e.pointerType,
        x: e.clientX - e.currentTarget.getBoundingClientRect().left,
      }),
      pointerup: (e) => ({
        type: "swipeEnded",
        width: e.currentTarget.getBoundingClientRect().width + e.clientY,
      }),
    },
  }, h("span", {}, "row"))]);
  const [div] = root.all("div");
  div!.rect = { x: 100, y: 0, width: 300, height: 40 };
  root.all("span")[0]!.pointer("pointerdown", {
    clientX: 130,
    pointerType: "pen",
  });
  div!.pointer("pointerup", { clientY: 5 });
  assert.deepEqual(actions, [
    { type: "swipeBegan", id: "pen", x: 30 },
    { type: "swipeEnded", width: 305 },
  ]);
  assert.equal(div!.captured, null, "nothing asked for capture");
});

Deno.test("a pointerdown captures only on capture: pointer, and with an action", () => {
  const { doc, root, actions, render } = setup();
  const began = (id: string): Action => ({ type: "swipeBegan", id, x: 0 });
  const touch = (e: PointerEvent, id: string) =>
    e.pointerType === "touch" ? began(id) : null;
  render([
    h("li", {
      key: "row",
      capture: "pointer",
      on: { pointerdown: (e) => touch(e, "row"), pointermove: began("moved") },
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

  inner!.pointer("pointerdown", { pointerId: 7, pointerType: "mouse" });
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
  assert.deepEqual([...doc.pointers.keys()], [9, 10, 11]);
});

Deno.test("a captured pointer that is up or cancelled gives lostpointercapture", () => {
  const { root, actions, render } = setup();
  render([h("div", {
    capture: "pointer",
    on: {
      pointerdown: { type: "swipeBegan", id: "a", x: 0 },
      lostpointercapture: { type: "swipeDropped" },
    },
  })]);
  const [div] = root.all("div");
  for (const end of ["pointerup", "pointercancel"] as const) {
    actions.length = 0;
    div!.pointer("pointerdown");
    div!.pointer(end);
    assert.deepEqual(actions, [
      { type: "swipeBegan", id: "a", x: 0 },
      { type: "swipeDropped" },
    ], end);
  }
});

// The swipe of README.md, with its state and update.
type Track = { id: string; title: string };
interface S {
  tracks: Track[];
  swipe: { id: string; startX: number; dx: number } | null;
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
      pointerdown: (e) =>
        e.pointerType === "touch"
          ? { type: "swipeBegan", id: t.id, x: e.clientX }
          : null,
      pointermove: (e) =>
        e.pointerType === "touch" ? { type: "swipeMoved", x: e.clientX } : null,
      pointerup: (e) =>
        e.pointerType === "touch"
          ? {
            type: "swipeEnded",
            width: e.currentTarget.getBoundingClientRect().width,
          }
          : null,
      pointercancel: { type: "swipeDropped" },
      click: { type: "opened", id: t.id },
    },
  }, t.title);

function update(s: S, a: Action): S {
  switch (a.type) {
    case "swipeBegan":
      return { ...s, swiped: false, swipe: { id: a.id, startX: a.x, dx: 0 } };
    case "swipeMoved":
      return s.swipe
        ? { ...s, swipe: { ...s.swipe, dx: Math.min(0, a.x - s.swipe.startX) } }
        : s;
    case "swipeEnded": {
      if (!s.swipe) return s;
      const { id, dx } = s.swipe;
      const gone = -dx > a.width / 3;
      const tracks = gone ? s.tracks.filter((t) => t.id !== id) : s.tracks;
      return { ...s, tracks, swipe: null, swiped: dx !== 0 };
    }
    case "swipeDropped":
      return { ...s, swipe: null };
    case "opened":
      return s.swiped ? s : { ...s, open: a.id };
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
    type: Parameters<FakeElement["pointer"]>[0],
    clientX: number,
  ) => li.pointer(type, { clientX, pointerType: "touch" });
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
  touch(a, "pointermove", 240);
  touch(a, "pointerup", 240);
  a.click();
  assert.equal(state().open, null, "the click after a swipe");
  touch(a, "pointerdown", 250);
  touch(a, "pointerup", 250);
  a.click();
  assert.equal(state().open, "a", "a tap opens");
});

Deno.test("a mouse neither swipes nor captures", () => {
  const { row, state } = swiping();
  const a = row("a");
  a.pointer("pointerdown", { clientX: 250 });
  a.pointer("pointermove", { clientX: 100 });
  assert.equal(a.captured, null);
  a.pointer("pointerup", { clientX: 100 });
  assert.equal(state().tracks.length, 2);
});
