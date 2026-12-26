import assert from "node:assert/strict";
import { renderer } from "../src/reconcile.ts";
import { type View, type Viewport, viewsOf } from "../src/view.ts";
import { windowed } from "../src/windowed.ts";
import { FakeDocument } from "./dom.ts";

type Action = { type: "scrolled"; by: number };
const h = viewsOf<Action>();

// A window 600px high, on a page 2000px high, and a list 200px high from y 100.
function setup(scrolls: "self" | "page" = "page") {
  const doc = new FakeDocument();
  doc.viewport.innerHeight = 600;
  doc.viewport.pageHeight = 2000;
  const root = doc.createElement("main");
  const actions: Action[] = [];
  const render = renderer<Action>(root, doc, (action) => actions.push(action));
  render([h("ul", {
    autoscroll: {
      edge: 40,
      scrolls,
      scrolled: (by) => ({ type: "scrolled", by }),
    },
  })]);
  const ul = root.all("ul")[0]!;
  ul.rect = { x: 0, y: 100, width: 300, height: 200 };
  ul.scrollHeight = 1000;
  ul.clientHeight = 200;
  const move = (clientY: number) => {
    doc.dispatch(null, "pointermove", { clientY });
    doc.tick();
  };
  return { doc, ul, actions, move };
}

Deno.test("page: near the window's bottom the page scrolls down, near its top up", () => {
  const { doc, ul, actions, move } = setup();
  move(590);
  move(590);
  assert.equal(doc.viewport.scrollY, 30);
  move(10);
  assert.equal(doc.viewport.scrollY, 15);
  assert.equal(ul.scrollTop, 0);
  assert.deepEqual(
    actions,
    [15, 15, -15].map((by) => ({ type: "scrolled", by })),
  );
});

Deno.test("page: in the middle of the window, even at the list's edge, nothing", () => {
  const { doc, ul, actions, move } = setup();
  for (const y of [110, 290, 300]) move(y);
  assert.equal(doc.viewport.scrollY, 0);
  assert.equal(ul.scrollTop, 0);
  assert.deepEqual(actions, []);
});

Deno.test("page: scrolled gets the step the page took, and nothing at an end", () => {
  const { doc, actions, move } = setup();
  move(0);
  doc.viewport.scroll(1395);
  move(600);
  move(600);
  assert.equal(doc.viewport.scrollY, 1400);
  assert.deepEqual(actions, [{ type: "scrolled", by: 5 }]);
});

Deno.test("self, given, scrolls the element at its edges, and not the page", () => {
  const { doc, ul, actions, move } = setup("self");
  move(290);
  move(200);
  move(590);
  assert.equal(ul.scrollTop, 35);
  assert.equal(doc.viewport.scrollY, 0);
  assert.deepEqual(actions, [15, 20].map((by) => ({ type: "scrolled", by })));
});

Deno.test("page: with no window and no viewport, the frame throws", () => {
  const doc = new FakeDocument();
  Object.defineProperty(doc, "viewport", { value: undefined });
  const root = doc.createElement("main");
  const render = renderer<Action>(root, doc, () => {});
  render([h("ul", {
    autoscroll: { edge: 40, scrolls: "page", scrolled: () => null },
  })]);
  doc.dispatch(null, "pointermove", { clientY: 0 });
  assert.throws(
    () => doc.tick(),
    /autoscroll "page": no window, and the document gives no viewport/,
  );
});

// A windowed list of rows of 50px, 300px down a page that scrolls, during a drag.
type Seen = { type: "seen" } & Viewport;
type PageAction = Seen | Action;
const g = viewsOf<PageAction>();
const rows = Array.from({ length: 1000 }, (_, i) => i);

Deno.test("a windowed list that watches the viewport follows a page autoscroll", () => {
  const doc = new FakeDocument();
  doc.viewport.innerHeight = 500;
  doc.viewport.pageHeight = 300 + 50 * rows.length;
  const root = doc.createElement("main");
  let seen: Viewport = { top: 0, height: 0 };
  const scrolled: number[] = [];
  const page = (): View<PageAction>[] => [
    g(
      "ul",
      {
        watch: { viewport: (v) => ({ type: "seen", ...v }) },
        autoscroll: {
          edge: 40,
          scrolls: "page",
          scrolled: (by) => ({ type: "scrolled", by }),
        },
      },
      windowed(
        rows,
        { ...seen, row: 50, overscan: 0, keep: [] },
        (r) => g("li", { key: r }, String(r)),
        (_height, before) => g("li", { key: `gap ${before}`, class: "gap" }),
      ),
    ),
  ];
  const draw = renderer<PageAction>(root, doc, (action) => {
    if (action.type === "seen") seen = action;
    else scrolled.push(action.by);
    draw(page());
  });
  draw(page());
  root.all("ul")[0]!.rect.y = 300;
  const drawn = () =>
    root.all("li").filter((li) => !li.attributes.has("class")).map((li) =>
      Number(li.text)
    );
  doc.viewport.scroll(300);
  doc.tick();
  assert.deepEqual(drawn(), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  // The frame after the last draw measures the list after the scroll in it.
  doc.dispatch(null, "pointermove", { clientY: 500 });
  doc.tick();
  assert.deepEqual(scrolled, [20]);
  assert.equal(seen.top, 20);
  assert.deepEqual(drawn(), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  doc.tick();
  doc.tick();
  assert.deepEqual(scrolled, [20, 20, 20]);
  assert.equal(seen.top, 60);
  assert.deepEqual(drawn(), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
});

Deno.test("a page autoscroll measures the list once per frame", () => {
  const doc = new FakeDocument();
  doc.viewport.innerHeight = 500;
  const root = doc.createElement("main");
  const render = renderer<PageAction>(root, doc, () => {});
  render([g("ul", {
    watch: { viewport: (v) => ({ type: "seen", ...v }) },
    autoscroll: {
      edge: 40,
      scrolls: "page",
      scrolled: (by) => ({ type: "scrolled", by }),
    },
  })]);
  const ul = root.all("ul")[0]!;
  let reads = 0;
  const read = ul.getBoundingClientRect.bind(ul);
  ul.getBoundingClientRect = () => (reads++, read());
  doc.tick();
  doc.dispatch(null, "pointermove", { clientY: 500 });
  for (let frame = 1; frame <= 3; frame++) {
    reads = 0;
    doc.tick();
    assert.equal(reads, 1, `frame ${frame}`);
  }
  assert.equal(doc.viewport.scrollY, 60);
});
