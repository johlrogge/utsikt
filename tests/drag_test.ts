import assert from "node:assert/strict";
import { renderer } from "../src/reconcile.ts";
import { type View, viewsOf } from "../src/view.ts";
import { FakeDocument, type FakeElement } from "./dom.ts";

// The drag to reorder of README.md, with its state and update.
type Action =
  | { type: "rowResized"; id: string; height: number }
  | { type: "dragBegan"; from: number; pointerId: number; y: number }
  | { type: "dragMoved"; pointerId: number; y: number }
  | { type: "dragEnded"; pointerId: number; y: number }
  | { type: "dragDropped"; pointerId: number }
  | { type: "dragCancelled" }
  | { type: "dragScrolled"; by: number };
const h = viewsOf<Action>();

type Row = { id: string; title: string };
interface Drag {
  from: number;
  pointerId: number;
  startY: number;
  y: number;
  scroll: number;
}
interface S {
  rows: Row[];
  heights: Record<string, number>;
  drag: Drag | null;
}

const list = (s: S): View<Action> => {
  const to = s.drag ? dropIndex(s, s.drag) : -1;
  return h("div", {
    role: "list",
    class: "rows",
    autoscroll: s.drag
      ? { edge: 40, scrolled: (by) => ({ type: "dragScrolled", by }) }
      : undefined,
    on: {
      // Captured moves come from the handle; a mouse moving over the list gives none.
      pointermove: ({ pointerId, clientY: y }) =>
        s.drag ? { type: "dragMoved", pointerId, y } : null,
      pointerup: ({ pointerId, clientY: y }) => ({
        type: "dragEnded",
        pointerId,
        y,
      }),
      pointercancel: ({ pointerId }) => ({ type: "dragDropped", pointerId }),
    },
  }, s.rows.map((r, i) => row(s, r, i, to)));
};

function row(s: S, r: Row, i: number, to: number): View<Action> {
  const dragged = i === s.drag?.from;
  return h(
    "div",
    {
      key: r.id,
      role: "listitem",
      class: ["row", dragged && "dragged", i === to && "drop"].filter(Boolean)
        .join(" "),
      overlay: dragged
        ? { kind: "gesture", close: { type: "dragCancelled" } }
        : undefined,
      watch: {
        resized: ({ height }) => ({ type: "rowResized", id: r.id, height }),
      },
    },
    h("span", {
      class: "handle",
      "aria-hidden": "true",
      capture: "pointer",
      on: {
        pointerdown: ({ pointerId, clientY: y }) =>
          s.drag ? null : { type: "dragBegan", from: i, pointerId, y },
      },
    }, "⠿"),
    r.title,
  );
}

/** Where the dragged row lands: after each other row whose middle its own passed. */
function dropIndex(s: S, drag: Drag): number {
  const heights = s.rows.map((r) => s.heights[r.id] ?? 0);
  const mids = heights.map((height, i) =>
    heights.slice(0, i).reduce((a, b) => a + b, 0) + height / 2
  );
  const mid = mids[drag.from]! + drag.y - drag.startY + drag.scroll;
  return mids.filter((m, i) => i !== drag.from && m < mid).length;
}

function update(s: S, a: Action): S {
  switch (a.type) {
    case "rowResized":
      return { ...s, heights: { ...s.heights, [a.id]: a.height } };
    case "dragBegan": {
      const { from, pointerId, y } = a;
      const drag = { from, pointerId, startY: y, y, scroll: 0 };
      return s.drag ? s : { ...s, drag };
    }
    case "dragScrolled": {
      const { drag } = s;
      return drag ? { ...s, drag: { ...drag, scroll: drag.scroll + a.by } } : s;
    }
    case "dragCancelled":
      return { ...s, drag: null };
  }
  // Only the pointer that began the drag moves, drops or ends it.
  const { drag } = s;
  if (drag?.pointerId !== a.pointerId) return s;
  switch (a.type) {
    case "dragMoved":
      return { ...s, drag: { ...drag, y: a.y } };
    case "dragEnded": {
      const rows = s.rows.filter((_, i) => i !== drag.from);
      rows.splice(dropIndex(s, { ...drag, y: a.y }), 0, s.rows[drag.from]!);
      return { ...s, rows, drag: null };
    }
    case "dragDropped":
      return { ...s, drag: null };
  }
}

// The list is 200px high from y 100 on screen, with 1000px to scroll through.
function dragging(heights: Record<string, number>) {
  const doc = new FakeDocument();
  const root = doc.createElement("main");
  let state: S = {
    rows: Object.keys(heights).map((id) => ({ id, title: id.toUpperCase() })),
    heights: {},
    drag: null,
  };
  const draw = renderer<Action>(root, doc, (action) => {
    state = update(state, action);
    draw([list(state)]);
  });
  draw([list(state)]);
  const [ul] = root.all("div");
  ul!.rect = { x: 0, y: 100, width: 300, height: 200 };
  ul!.scrollHeight = 1000;
  ul!.clientHeight = 200;
  // The list's rows, in the order drawn, and the one with the title of `id`.
  const rows = () => ul!.all("div");
  const row = (id: string) =>
    rows().find((div) => div.text.endsWith(id.toUpperCase()))!;
  for (const [id, height] of Object.entries(heights)) {
    row(id).size = { width: 300, height };
  }
  doc.deliver();
  const handle = (id: string) => row(id).all("span")[0]!;
  const order = () => state.rows.map((r) => r.id).join("");
  const classes = () =>
    Object.fromEntries(
      rows().map((div) => [
        div.text.at(-1)!.toLowerCase(),
        div.getAttribute("class"),
      ]),
    );
  const listening = () => doc.listeners.length + doc.capturing.length;
  return {
    doc,
    root,
    rows,
    row,
    handle,
    order,
    classes,
    listening,
    state: () => state,
    draw: (views: View<Action>[]) => draw(views),
  };
}

const even = { a: 40, b: 40, c: 40, d: 40 };
// The title of b wraps to two lines.
const uneven = { a: 40, b: 80, c: 40, d: 40 };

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
  assert.deepEqual(rows().map((div) => div.text), [
    "⠿A",
    "⠿D",
    "⠿B",
    "⠿C",
  ]);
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

Deno.test("autoscroll moves the drop index while the pointer stands still", () => {
  const rows = Object.fromEntries(
    [..."abcdefghij"].map((id) => [id, 40]),
  );
  const { doc, root, handle, order, classes, state } = dragging(rows);
  const [ul] = root.all("div");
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
  assert.equal(ul!.scrollTop, 45);
  assert.equal(state().drag?.scroll, 45);
  assert.equal(classes().f, "row drop");
  a.pointer("pointerup", { clientY: 290 });
  assert.equal(order(), "bcdefaghij");
});

Deno.test("a second pointer neither starts, moves, drops nor ends the drag", () => {
  const { handle, order, state } = dragging(uneven);
  const [a, c] = [handle("a"), handle("c")];
  a.pointer("pointerdown", { clientY: 120 });
  c.pointer("pointerdown", { clientY: 230, pointerId: 2 });
  assert.equal(c.captured, null, "its pointerdown gave nothing");
  c.pointer("pointermove", { clientY: 100, pointerId: 2 });
  c.pointer("pointercancel", { clientY: 100, pointerId: 2 });
  c.pointer("pointerdown", { clientY: 230, pointerId: 3 });
  c.pointer("pointerup", { clientY: 100, pointerId: 3 });
  assert.deepEqual(state().drag, {
    from: 0,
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
