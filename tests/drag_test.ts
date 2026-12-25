import assert from "node:assert/strict";
import { renderer } from "../src/reconcile.ts";
import { type View, viewsOf } from "../src/view.ts";
import { FakeDocument, type FakeElement } from "./dom.ts";

// The drag to reorder of README.md, with its state and update.
type Action =
  | { type: "rowResized"; id: string; height: number }
  | { type: "removed"; id: string }
  | { type: "pressed" }
  | { type: "opened"; id: string }
  | { type: "dragBegan"; id: string; pointerId: number; y: number }
  | { type: "dragMoved"; pointerId: number; y: number }
  | { type: "dragEnded"; pointerId: number; y: number }
  | { type: "dragDropped"; pointerId: number }
  | { type: "dragCancelled" }
  | { type: "dragScrolled"; by: number };
const h = viewsOf<Action>();

type Row = { id: string; title: string };
interface Drag {
  id: string;
  pointerId: number;
  startY: number;
  y: number;
  scroll: number;
}
interface S {
  rows: Row[];
  heights: Record<string, number>;
  drag: Drag | null;
  dragged: boolean;
  open: string | null;
}

const list = (s: S): View<Action> => {
  const to = s.drag ? dropIndex(s, s.drag) : -1;
  return h("ul", {
    class: "rows",
    autoscroll: s.drag
      ? { edge: 40, scrolled: (by) => ({ type: "dragScrolled", by }) }
      : undefined,
  }, s.rows.map((r, i) => row(s, r, i === to)));
};

function row(s: S, r: Row, drop: boolean): View<Action> {
  const dragged = r.id === s.drag?.id;
  return h(
    "li",
    {
      key: r.id,
      class: ["row", dragged && "dragged", drop && "drop"].filter(Boolean).join(
        " ",
      ),
      overlay: dragged
        ? { kind: "gesture", close: { type: "dragCancelled" } }
        : undefined,
      watch: {
        resized: ({ height }) => ({ type: "rowResized", id: r.id, height }),
      },
      on: {
        pointerdown: () => s.dragged ? { type: "pressed" } : null,
        click: { type: "opened", id: r.id },
      },
    },
    h("span", {
      class: "handle",
      "aria-hidden": "true",
      capture: "pointer",
      on: {
        pointerdown: ({ button, pointerId, clientY: y }) =>
          s.drag || button !== 0
            ? null
            : { type: "dragBegan", id: r.id, pointerId, y },
        // Every handle hears the end, which may come before the drag is drawn.
        pointerup: ({ pointerId, clientY: y }) => ({
          type: "dragEnded",
          pointerId,
          y,
        }),
        pointercancel: ({ pointerId }) => ({ type: "dragDropped", pointerId }),
        lostpointercapture: ({ pointerId }) => ({
          type: "dragDropped",
          pointerId,
        }),
        // Only the dragged row's handle hears the moves, as it captured the pointer.
        ...dragged
          ? {
            pointermove: ({ pointerId, clientY: y }) => ({
              type: "dragMoved",
              pointerId,
              y,
            }),
          }
          : {},
      },
    }, "⠿"),
    r.title,
  );
}

/** Where the dragged row lands: after each other row whose middle its own passed. */
function dropIndex(s: S, drag: Drag): number {
  const from = s.rows.findIndex((r) => r.id === drag.id);
  const heights = s.rows.map((r) => s.heights[r.id] ?? 0);
  const mids = heights.map((height, i) =>
    heights.slice(0, i).reduce((a, b) => a + b, 0) + height / 2
  );
  const mid = mids[from]! + drag.y - drag.startY + drag.scroll;
  return mids.filter((m, i) => i !== from && m < mid).length;
}

/** The rows changed: heights only for those left, and a drag whose row went ends. */
function withRows(s: S, rows: Row[]): S {
  const left = (id: string) => rows.some((r) => r.id === id);
  const heights = Object.fromEntries(
    Object.entries(s.heights).filter(([id]) => left(id)),
  );
  const next = { ...s, rows, heights };
  return s.drag && !left(s.drag.id) ? ended(next) : next;
}

// The browser may still give a click, and the state ignores it until the next press.
const ended = (s: S): S => ({ ...s, drag: null, dragged: true });

function update(s: S, a: Action): S {
  switch (a.type) {
    case "rowResized":
      return { ...s, heights: { ...s.heights, [a.id]: a.height } };
    case "removed":
      return withRows(s, s.rows.filter((r) => r.id !== a.id));
    case "pressed":
      return { ...s, dragged: false };
    case "opened":
      return s.dragged ? s : { ...s, open: a.id };
    case "dragBegan": {
      const { id, pointerId, y } = a;
      const drag = { id, pointerId, startY: y, y, scroll: 0 };
      return s.drag ? s : { ...s, drag, dragged: false };
    }
    case "dragScrolled": {
      const { drag } = s;
      return drag ? { ...s, drag: { ...drag, scroll: drag.scroll + a.by } } : s;
    }
    case "dragCancelled":
      return ended(s);
  }
  // Only the pointer that began the drag moves, drops or ends it.
  const { drag } = s;
  if (drag?.pointerId !== a.pointerId) return s;
  switch (a.type) {
    case "dragMoved":
      return { ...s, drag: { ...drag, y: a.y } };
    case "dragEnded": {
      const rows = s.rows.filter((r) => r.id !== drag.id);
      const moved = s.rows.filter((r) => r.id === drag.id);
      rows.splice(dropIndex(s, { ...drag, y: a.y }), 0, ...moved);
      return ended(withRows(s, rows));
    }
    case "dragDropped":
      return ended(s);
  }
}

// The list is 200px high from y 100 on screen, with 1000px to scroll through. Each
// action draws at once, or, `later`, at the next `flush`, as a browser's frame does.
function dragging(heights: Record<string, number>, later = false) {
  const doc = new FakeDocument();
  const root = doc.createElement("main");
  let state: S = {
    rows: Object.keys(heights).map((id) => ({ id, title: id.toUpperCase() })),
    heights: {},
    drag: null,
    dragged: false,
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
  const [ul] = root.all("ul");
  ul!.rect = { x: 0, y: 100, width: 300, height: 200 };
  ul!.scrollHeight = 1000;
  ul!.clientHeight = 200;
  // The rows, in the order drawn, and the one with the title of `id`.
  const rows = () => ul!.all("li");
  const row = (id: string) =>
    rows().find((li) => li.text.endsWith(id.toUpperCase()))!;
  for (const [id, height] of Object.entries(heights)) {
    row(id).size = { width: 300, height };
  }
  doc.deliver();
  const handle = (id: string) => row(id).all("span")[0]!;
  const order = () => state.rows.map((r) => r.id).join("");
  const classes = () =>
    Object.fromEntries(
      rows().map((
        li,
      ) => [li.text.at(-1)!.toLowerCase(), li.getAttribute("class")]),
    );
  const listening = () => doc.listeners.length + doc.capturing.length;
  return {
    doc,
    ul: ul!,
    rows,
    row,
    handle,
    order,
    classes,
    listening,
    dispatch,
    flush,
    state: () => state,
    draw: (views: View<Action>[]) => draw(views),
  };
}

const even = { a: 40, b: 40, c: 40, d: 40 };
// The title of b wraps to two lines.
const uneven = { a: 40, b: 80, c: 40, d: 40 };
const ten = Object.fromEntries([..."abcdefghij"].map((id) => [id, 40]));

const drag = (
  handle: FakeElement,
  ys: number[],
  end: "pointerup" | "pointercancel" = "pointerup",
) => {
  handle.pointer("pointerdown", { clientY: ys[0]! });
  for (const clientY of ys) handle.pointer("pointermove", { clientY });
  handle.pointer(end, { clientY: ys.at(-1)! });
};

Deno.test("a row dragged down lands after the rows whose middle it passed", () => {
  const { handle, order, classes } = dragging(uneven);
  const a = handle("a");
  a.pointer("pointerdown", { clientY: 120 });
  assert.equal(a.captured, 1);
  a.pointer("pointermove", { clientY: 250 });
  assert.deepEqual(classes(), {
    a: "row dragged",
    b: "row",
    c: "row drop",
    d: "row",
  });
  assert.equal(order(), "abcd", "nothing moves before the pointer is up");
  assert.equal(a.captured, 1, "the drawn overlay kept the handle's node");
  a.pointer("pointerup", { clientY: 250 });
  assert.equal(order(), "bcad");
  assert.deepEqual(Object.values(classes()), ["row", "row", "row", "row"]);
});

Deno.test("a row dragged up lands before the rows whose middle it passed", () => {
  const { rows, handle, order } = dragging(uneven);
  drag(handle("d"), [280, 170]);
  assert.equal(order(), "adbc");
  assert.deepEqual(rows().map((li) => li.text), ["⠿A", "⠿D", "⠿B", "⠿C"]);
});

Deno.test("a row lands first, or last, past the end of the list", () => {
  const first = dragging(uneven);
  drag(first.handle("c"), [250, 100]);
  assert.equal(first.order(), "cabd");
  const last = dragging(uneven);
  drag(last.handle("a"), [120, 290]);
  assert.equal(last.order(), "bcda");
});

Deno.test("a row dragged a little stays, with its drop line on itself", () => {
  const { handle, order, classes } = dragging(uneven);
  const a = handle("a");
  a.pointer("pointerdown", { clientY: 120 });
  a.pointer("pointermove", { clientY: 130 });
  assert.equal(classes().a, "row dragged drop");
  a.pointer("pointerup", { clientY: 130 });
  assert.equal(order(), "abcd");
});

Deno.test("the drop index follows the rows' own heights", () => {
  for (
    const [heights, expected] of [[even, "bacd"], [uneven, "abcd"]] as const
  ) {
    const { handle, order } = dragging(heights);
    drag(handle("a"), [120, 170]);
    assert.equal(order(), expected, JSON.stringify(heights));
  }
  const { doc, row, handle, order, state } = dragging(even);
  doc.resize(row("b"), { width: 300, height: 80 });
  assert.equal(state().heights.b, 80, "a row that wraps tells it");
  drag(handle("a"), [120, 170]);
  assert.equal(order(), "abcd");
});

Deno.test("only a press of the main button starts a drag", () => {
  const { handle, state, listening } = dragging(uneven);
  const a = handle("a");
  a.pointer("pointerdown", { clientY: 120, button: 2 });
  assert.equal(a.captured, null);
  assert.equal(state().drag, null);
  assert.equal(listening(), 0);
});

Deno.test("Esc cancels the drag, and the pointer's up moves nothing", () => {
  const { doc, handle, order, classes, listening, state } = dragging(uneven);
  const a = handle("a");
  a.pointer("pointerdown", { clientY: 120 });
  a.pointer("pointermove", { clientY: 250 });
  doc.press("Escape");
  assert.equal(state().drag, null);
  assert.deepEqual(Object.values(classes()), ["row", "row", "row", "row"]);
  assert.equal(listening(), 0, "no overlay, no autoscroll");
  a.pointer("pointermove", { clientY: 260 });
  a.pointer("pointerup", { clientY: 260 });
  assert.equal(order(), "abcd");
});

Deno.test("a cancelled pointer drops the drag, with no reorder", () => {
  const { handle, order, state, listening } = dragging(uneven);
  drag(handle("a"), [120, 250], "pointercancel");
  assert.equal(order(), "abcd");
  assert.equal(state().drag, null);
  assert.equal(listening(), 0);
});

Deno.test("a lost capture drops the drag, with no reorder", () => {
  const { doc, handle, order, state } = dragging(uneven);
  const a = handle("a");
  a.pointer("pointerdown", { clientY: 120 });
  a.pointer("pointermove", { clientY: 250 });
  doc.pointers.set(1, null);
  doc.dispatch(a, "lostpointercapture", { pointerId: 1 });
  assert.equal(state().drag, null);
  a.pointer("pointerup", { clientY: 250 });
  assert.equal(order(), "abcd");
});

Deno.test("drawn after the event, the lost capture that follows an up is ignored", () => {
  const { handle, order, state, flush } = dragging(uneven, true);
  const a = handle("a");
  a.pointer("pointerdown", { clientY: 120 });
  flush();
  a.pointer("pointermove", { clientY: 250 });
  a.pointer("pointerup", { clientY: 250 });
  flush();
  assert.equal(order(), "bcad");
  assert.equal(state().drag, null);
});

Deno.test("a press released before the drag is drawn ends the drag", () => {
  const { handle, order, state, flush } = dragging(uneven, true);
  const a = handle("a");
  a.pointer("pointerdown", { clientY: 120 });
  a.pointer("pointerup", { clientY: 120 });
  flush();
  assert.equal(state().drag, null);
  assert.equal(order(), "abcd");
  assert.equal(handle("a").captured, null);
});

Deno.test("a row removed during its drag ends the drag, with no reorder", () => {
  const { handle, order, state, listening, dispatch } = dragging(uneven);
  const b = handle("b");
  b.pointer("pointerdown", { clientY: 160 });
  b.pointer("pointermove", { clientY: 250 });
  dispatch({ type: "removed", id: "b" });
  assert.equal(order(), "acd");
  assert.equal(state().drag, null);
  assert.deepEqual(state().heights, { a: 40, c: 40, d: 40 });
  assert.equal(listening(), 0);
  b.pointer("pointerup", { clientY: 250 });
  assert.equal(order(), "acd");
});

Deno.test("another row removed during a drag keeps it, and its height goes", () => {
  const { handle, order, state, dispatch } = dragging(uneven);
  const a = handle("a");
  a.pointer("pointerdown", { clientY: 120 });
  dispatch({ type: "removed", id: "b" });
  assert.deepEqual(state().heights, { a: 40, c: 40, d: 40 });
  a.pointer("pointermove", { clientY: 170 });
  a.pointer("pointerup", { clientY: 170 });
  assert.equal(order(), "cad");
});

Deno.test("the click after a drag is ignored, and one after a press opens", () => {
  const { row, handle, state } = dragging(uneven);
  drag(handle("a"), [120, 250]);
  handle("a").click();
  assert.equal(state().open, null, "the click after a drag");
  row("b").pointer("pointerdown");
  row("b").pointer("pointerup");
  row("b").click();
  assert.equal(state().open, "b");
});

Deno.test("autoscroll moves the drop index while the pointer stands still", () => {
  const { doc, ul, handle, order, classes, state } = dragging(ten);
  const a = handle("a");
  a.pointer("pointerdown", { clientY: 120 });
  a.pointer("pointermove", { clientY: 290 });
  assert.equal(classes().e, "row drop");
  doc.tick();
  doc.tick();
  assert.equal(
    classes().e,
    "row drop",
    "its middle at 205, then 220: not past f's",
  );
  doc.tick();
  assert.equal(ul.scrollTop, 45);
  assert.equal(state().drag?.scroll, 45);
  assert.equal(classes().f, "row drop");
  a.pointer("pointerup", { clientY: 290 });
  assert.equal(order(), "bcdefaghij");
});

Deno.test("in a list scrolled before the drag, only the drag's own scroll counts", () => {
  const { doc, ul, handle, order, classes } = dragging(ten);
  ul.scrollTop = 200;
  // f is at the list's top on screen, from y 100.
  const f = handle("f");
  f.pointer("pointerdown", { clientY: 120 });
  f.pointer("pointermove", { clientY: 170 });
  assert.equal(classes().g, "row drop");
  f.pointer("pointermove", { clientY: 110 });
  doc.tick();
  doc.tick();
  assert.equal(ul.scrollTop, 170);
  assert.equal(classes().e, "row drop", "its middle back at e's, not past it");
  f.pointer("pointerup", { clientY: 110 });
  assert.equal(order(), "abcdfeghij");
});

Deno.test("a second pointer neither starts, moves, drops nor ends the drag", () => {
  const { handle, order, state } = dragging(uneven);
  const [a, c] = [handle("a"), handle("c")];
  a.pointer("pointerdown", { clientY: 120 });
  c.pointer("pointerdown", { clientY: 230, pointerId: 2 });
  assert.equal(c.captured, null, "its pointerdown gave nothing");
  a.pointer("pointermove", { clientY: 100, pointerId: 2 });
  a.pointer("pointercancel", { clientY: 100, pointerId: 2 });
  a.pointer("pointerdown", { clientY: 230, pointerId: 3 });
  a.pointer("pointerup", { clientY: 100, pointerId: 3 });
  assert.deepEqual(state().drag, {
    id: "a",
    pointerId: 1,
    startY: 120,
    y: 120,
    scroll: 0,
  });
  a.pointer("pointerup", { clientY: 250 });
  assert.equal(order(), "bcad");
});

Deno.test("nothing listens or frames once the drag ends", () => {
  const { doc, handle, listening } = dragging(uneven);
  const a = handle("a");
  a.pointer("pointerdown", { clientY: 120 });
  a.pointer("pointermove", { clientY: 290 });
  assert.equal(listening(), 3, "the overlay's two, and autoscroll's");
  assert.equal(doc.frames.length, 1);
  a.pointer("pointerup", { clientY: 290 });
  doc.tick();
  assert.equal(listening(), 0);
  assert.equal(doc.frames.length, 0);
});

Deno.test("a page drawn empty during a drag leaves nothing behind", () => {
  const { doc, handle, listening, draw } = dragging(uneven);
  const a = handle("a");
  a.pointer("pointerdown", { clientY: 120 });
  a.pointer("pointermove", { clientY: 290 });
  assert.equal(doc.resizer?.nodes.length, 4);
  draw([]);
  doc.tick();
  assert.equal(listening(), 0);
  assert.equal(doc.frames.length, 0);
  assert.deepEqual(doc.resizer?.nodes, []);
});
