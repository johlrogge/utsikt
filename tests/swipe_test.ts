import assert from "node:assert/strict";
import { renderer } from "../src/reconcile.ts";
import { type View, viewsOf } from "../src/view.ts";
import { FakeDocument, type FakeElement, type PointerType } from "./dom.ts";

type Action =
  | { type: "pressed" }
  | { type: "touched"; pointerId: number; x: number; y: number }
  | { type: "scrolled"; pointerId: number }
  | { type: "swipeMoved"; id: string; pointerId: number; x: number }
  | { type: "swipeEnded"; pointerId: number; width: number }
  | { type: "swipeDropped"; pointerId: number }
  | { type: "opened"; id: string }
  | { type: "removed"; id: string };
const h = viewsOf<Action>();

// The swipe of README.md, with its state and update.
type Track = { id: string; title: string };
interface S {
  tracks: Track[];
  swipe: {
    id: string | null;
    pointerId: number;
    startX: number;
    startY: number;
    dx: number;
    scrolling: boolean;
  } | null;
  swiped: boolean;
  open: string | null;
}

const list = (s: S): View<Action> =>
  h("ul", {
    class: "tracks",
    on: {
      // The list hears the press, the end and a scroll: it captures nothing.
      pointerdown: ({ pointerType, pointerId, clientX: x, clientY: y }) =>
        pointerType === "touch"
          ? { type: "touched", pointerId, x, y }
          : s.swiped
          ? { type: "pressed" }
          : null,
      // Past 10px more down than across, while no row has it, the touch is a scroll.
      pointermove: ({ pointerId, clientX: x, clientY: y }) =>
        s.swipe?.pointerId === pointerId && s.swipe.id === null &&
          Math.abs(y - s.swipe.startY) >
            Math.max(10, Math.abs(x - s.swipe.startX))
          ? { type: "scrolled", pointerId }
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
    },
  }, s.tracks.map((t) => track(s, t)));

const track = (s: S, t: Track): View<Action> =>
  h(
    "li",
    {
      key: t.id,
      class: "track",
      capture: "pointer",
      style: { "--swipe-dx": `${s.swipe?.id === t.id ? s.swipe.dx : 0}px` },
      on: {
        // Past 10px more to the left than down, the row takes the swipe, and captures
        // the finger, unless the touch is a scroll.
        pointermove: ({ pointerId, clientX: x, clientY: y }) =>
          s.swipe?.pointerId === pointerId && (s.swipe.id === t.id ||
              !s.swipe.scrolling &&
                s.swipe.startX - x > Math.max(10, Math.abs(y - s.swipe.startY)))
            ? { type: "swipeMoved", id: t.id, pointerId, x }
            : null,
      },
    },
    h(
      "button",
      { type: "button", on: { click: { type: "opened", id: t.id } } },
      t.title,
    ),
  );

function update(s: S, a: Action): S {
  if (a.type === "opened") return s.swiped ? s : { ...s, open: a.id };
  if (a.type === "pressed") return { ...s, swiped: false };
  // A row that goes takes its swipe: the browser tells the document, not the row, that
  // the capture went with it.
  if (a.type === "removed") {
    const tracks = s.tracks.filter((t) => t.id !== a.id);
    return { ...s, tracks, swipe: s.swipe?.id === a.id ? null : s.swipe };
  }
  if (a.type === "touched") {
    const { pointerId, x: startX, y: startY } = a;
    const swipe = {
      id: null,
      pointerId,
      startX,
      startY,
      dx: 0,
      scrolling: false,
    };
    return s.swipe ? s : { ...s, swiped: false, swipe };
  }
  // Only the finger that began the swipe moves it.
  const { swipe } = s;
  if (swipe?.pointerId !== a.pointerId) return s;
  switch (a.type) {
    case "swipeMoved": {
      const dx = Math.min(0, a.x - swipe.startX);
      return { ...s, swipe: { ...swipe, id: a.id, dx } };
    }
    case "swipeEnded": {
      const gone = -swipe.dx > a.width / 3;
      const tracks = s.tracks.filter((t) => !gone || t.id !== swipe.id);
      return { ...s, tracks, swipe: null, swiped: swipe.id !== null };
    }
    case "scrolled":
      return { ...s, swipe: { ...swipe, scrolling: true } };
    case "swipeDropped":
      return { ...s, swipe: null };
  }
}

// With `later`, the draws wait for `flush`, as a browser's wait for the next frame.
function swiping(later = false) {
  const doc = new FakeDocument();
  const root = doc.createElement("main");
  let state: S = {
    tracks: [{ id: "a", title: "A" }, { id: "b", title: "B" }],
    swipe: null,
    swiped: false,
    open: null,
  };
  const queued: (() => void)[] = [];
  const flush = () => queued.splice(0).forEach((draw) => draw());
  const dispatch = (action: Action) => {
    state = update(state, action);
    queued.push(() => draw([list(state)]));
    if (!later) flush();
  };
  const draw = renderer<Action>(root, doc, dispatch);
  draw([list(state)]);
  root.all("ul")[0]!.rect = { x: 0, y: 0, width: 300, height: 80 };
  const row = (id: string) =>
    root.all("li").find((li) => li.text === id.toUpperCase())!;
  const button = (id: string) => row(id).all("button")[0]!;
  const touch = (
    at: FakeElement,
    type: PointerType,
    clientX: number,
    pointerId = 1,
    clientY = 0,
  ) => at.pointer(type, { clientX, clientY, pointerId, pointerType: "touch" });
  return { root, row, button, touch, dispatch, flush, state: () => state };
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

Deno.test("a swipe starts on the row's button, and a tap on it opens", () => {
  const { row, button, touch, state } = swiping();
  const [a, play] = [row("a"), button("a")];
  touch(play, "pointerdown", 250);
  touch(play, "pointermove", 244);
  assert.deepEqual([a.captured, play.captured], [null, 1], "not yet a swipe");
  touch(play, "pointermove", 200);
  assert.deepEqual([a.captured, play.captured], [1, null], "the row took it");
  assert.equal(
    state().swipe?.id,
    "a",
    "the button's lost capture drops nothing",
  );
  assert.equal(a.style.getPropertyValue("--swipe-dx"), "-50px");
  touch(play, "pointerup", 200);
  play.click();
  assert.equal(state().open, null, "the click after a swipe");
  touch(play, "pointerdown", 250);
  touch(play, "pointermove", 244);
  touch(play, "pointerup", 244);
  assert.equal(a.captured, null);
  play.click();
  assert.equal(state().open, "a", "a tap that drifts a few pixels opens");
});

Deno.test("a cancelled swipe is dropped, and a press away from the rows ends", () => {
  const { root, row, touch, state } = swiping();
  const a = row("a");
  touch(a, "pointerdown", 250);
  touch(a, "pointermove", 230);
  touch(a, "pointercancel", 230);
  assert.equal(a.style.getPropertyValue("--swipe-dx"), "0px");
  assert.equal(state().swipe, null);
  const [ul] = root.all("ul");
  touch(ul!, "pointerdown", 250);
  touch(ul!, "pointerup", 250);
  assert.equal(state().swipe, null);
  touch(a, "pointerdown", 250);
  touch(a, "pointermove", 120);
  touch(a, "pointerup", 120);
  assert.deepEqual(root.all("li").map((li) => li.text), ["B"], "swipes again");
});

Deno.test("a row removed during its swipe takes the swipe, and the next one works", () => {
  const { root, row, button, touch, dispatch, state } = swiping();
  touch(button("a"), "pointerdown", 250);
  touch(button("a"), "pointermove", 200);
  assert.equal(row("a").captured, 1);
  dispatch({ type: "removed", id: "a" });
  assert.equal(state().swipe, null);
  const b = row("b");
  touch(b, "pointerdown", 250, 2);
  touch(b, "pointermove", 120, 2);
  touch(b, "pointerup", 120, 2);
  assert.deepEqual(root.all("li"), []);
});

Deno.test("a move before the press is drawn gives null, and captures nothing", () => {
  const { row, button, touch, flush, state } = swiping(true);
  const [a, play] = [row("a"), button("a")];
  touch(play, "pointerdown", 250);
  touch(play, "pointermove", 200);
  assert.deepEqual([a.captured, play.captured], [null, 1]);
  assert.equal(state().swipe?.id, null);
  flush();
  touch(play, "pointermove", 190);
  assert.equal(a.captured, 1, "the next move, drawn after the press, takes it");
  flush();
  assert.equal(a.style.getPropertyValue("--swipe-dx"), "-60px");
});

Deno.test("a mouse doesn't swipe, and its click after a swipe opens", () => {
  const { row, button, touch, state } = swiping();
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
  button("a").click();
  assert.equal(state().open, "a");
});

Deno.test("a second finger neither starts, moves nor ends the swipe", () => {
  const { row, touch, state } = swiping();
  const [a, b] = [row("a"), row("b")];
  touch(a, "pointerdown", 250);
  touch(b, "pointerdown", 250, 2);
  touch(b, "pointermove", 100, 2);
  touch(b, "pointerup", 100, 2);
  assert.equal(b.captured, null);
  assert.deepEqual(state().swipe, {
    id: null,
    pointerId: 1,
    startX: 250,
    startY: 0,
    dx: 0,
    scrolling: false,
  });
  touch(a, "pointermove", 240);
  touch(a, "pointerup", 240);
  assert.equal(state().tracks.length, 2);
  assert.equal(state().swipe, null);
});

Deno.test("a touch that moves more down than across first is a scroll, for good", () => {
  const { root, row, button, touch, state } = swiping();
  const [a, play] = [row("a"), button("a")];
  touch(play, "pointerdown", 250, 1, 10);
  touch(play, "pointermove", 244, 1, 18);
  assert.equal(
    state().swipe?.scrolling,
    false,
    "within 10px, not yet a scroll",
  );
  touch(play, "pointermove", 235, 1, 40);
  assert.equal(state().swipe?.scrolling, true, "more down than across");
  touch(play, "pointermove", 100, 1, 40);
  touch(a, "pointermove", 80, 1, 40);
  assert.deepEqual([a.captured, play.captured], [null, 1], "no row took it");
  assert.equal(state().swipe?.id, null);
  assert.equal(a.style.getPropertyValue("--swipe-dx"), "0px");
  touch(play, "pointerup", 80, 1, 40);
  assert.deepEqual(root.all("li").map((li) => li.text), ["A", "B"]);
  assert.equal(state().swipe, null, "it ends with the touch");
  touch(play, "pointerdown", 250, 2, 10);
  touch(play, "pointermove", 230, 2, 45);
  assert.deepEqual([a.captured, play.captured], [null, 2], "down and left");
  assert.equal(state().swipe?.scrolling, true, "more down than left scrolls");
  touch(play, "pointerup", 230, 2, 45);
  touch(play, "pointerdown", 250, 3, 10);
  touch(play, "pointermove", 200, 3, 30);
  assert.equal(a.captured, 3, "the next touch, more across, swipes");
});
