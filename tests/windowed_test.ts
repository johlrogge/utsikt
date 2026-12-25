import assert from "node:assert/strict";
import { renderer } from "../src/reconcile.ts";
import { type View, viewsOf } from "../src/view.ts";
import { type Window, windowed } from "../src/windowed.ts";
import { FakeDocument, type FakeElement } from "./dom.ts";

// The pure helper, on 100k numbers, each row drawn as its index and each gap as its
// height and the row after it.
type Drawn = { row: number } | { gap: number; before: number };

const many = Array.from({ length: 100_000 }, (_, i) => i);
const at = (w: Partial<Window>, rows: readonly number[] = many): Drawn[] =>
  windowed<number, Drawn>(
    rows,
    { top: 0, height: 480, row: 48, overscan: 96, keep: [], ...w },
    (r, i) => {
      assert.equal(r, rows[i]);
      return { row: i };
    },
    (gap, before) => ({ gap, before }),
  );

const drawnRows = (d: Drawn[]) => d.flatMap((x) => "row" in x ? [x.row] : []);
const range = (from: number, to: number) =>
  Array.from({ length: to - from }, (_, k) => from + k);

// Gaps and rows add up to the whole, no gap is 0 high, no two are adjacent, the rows
// are in index order, and each gap ends at the row it names.
function invariants(d: Drawn[], length = many.length, row = 48) {
  let index = 0;
  let height = 0;
  d.forEach((x, k) => {
    if ("row" in x) {
      assert.ok(x.row >= index, "in index order");
      assert.equal(x.row, index, "a row comes right after what is before it");
      index = x.row + 1;
      height += row;
    } else {
      assert.ok(x.gap > 0, "no 0-high gap");
      assert.ok(!("gap" in (d[k - 1] ?? {})), "no two gaps adjacent");
      index += x.gap / row;
      assert.equal(index, x.before, "a gap ends where its row begins");
      height += x.gap;
    }
  });
  assert.equal(index, length);
  assert.equal(height, length * row);
}

Deno.test("windowed draws the rows near the visible part, and gaps for the rest", () => {
  const top = at({});
  assert.deepEqual(drawnRows(top), range(0, 12));
  assert.deepEqual(top.at(-1), { gap: (100_000 - 12) * 48, before: 100_000 });
  invariants(top);

  const middle = at({ top: 48 * 500 });
  assert.deepEqual(drawnRows(middle), range(498, 512));
  assert.deepEqual(middle[0], { gap: 498 * 48, before: 498 });
  invariants(middle);

  // A top between two rows draws the one it cuts.
  const between = at({ top: 48 * 500 + 10 });
  assert.deepEqual(drawnRows(between), range(498, 513));
  invariants(between);

  const bottom = at({ top: 48 * 100_000 - 480 });
  assert.deepEqual(drawnRows(bottom), range(99_988, 100_000));
  assert.ok("row" in bottom.at(-1)!, "no gap after the last row");
  invariants(bottom);
});

Deno.test("windowed draws a kept row wherever it is, with a gap on each side", () => {
  const above = at({ top: 48 * 500, keep: [3] });
  assert.deepEqual(drawnRows(above), [3, ...range(498, 512)]);
  assert.deepEqual(above.slice(0, 3), [
    { gap: 3 * 48, before: 3 },
    { row: 3 },
    { gap: (498 - 4) * 48, before: 498 },
  ]);
  invariants(above);

  const below = at({ top: 48 * 500, keep: [99_999, 70_000] });
  assert.deepEqual(drawnRows(below), [...range(498, 512), 70_000, 99_999]);
  invariants(below);

  const inside = at({ top: 48 * 500, keep: [505, 505] });
  assert.deepEqual(drawnRows(inside), range(498, 512));
  invariants(inside);

  // Next to the range, a kept row needs no gap.
  const next = at({ top: 48 * 500, keep: [512, 0] });
  assert.deepEqual(drawnRows(next), [0, ...range(498, 513)]);
  invariants(next);
});

Deno.test("windowed keeps nothing for an index out of range", () => {
  for (const keep of [[-1], [100_000], [1.5], [Number.NaN]]) {
    assert.deepEqual(at({ keep }), at({}));
  }
});

Deno.test("windowed draws the end of a list that shrank below the top", () => {
  const short = range(0, 30);
  const d = at({ top: 48 * 500 }, short);
  assert.deepEqual(drawnRows(d), range(18, 30));
  assert.deepEqual(d[0], { gap: 18 * 48, before: 18 });
  invariants(d, 30);
  // One shorter than the list's height draws it all.
  assert.deepEqual(
    at({ top: 48 * 500 }, range(0, 5)),
    range(0, 5).map((row) => ({ row })),
  );
});

Deno.test("windowed of an empty list draws nothing", () => {
  assert.deepEqual(at({}, []), []);
  assert.deepEqual(at({ top: 1000, keep: [0, -1] }, []), []);
});

Deno.test("windowed with no height draws the overscan only", () => {
  assert.deepEqual(drawnRows(at({ height: 0 })), range(0, 2));
  const none = at({ height: 0, overscan: 0, top: 480 });
  assert.deepEqual(none, [{ gap: 100_000 * 48, before: 100_000 }]);
  invariants(none);
  invariants(at({ height: 0, keep: [7] }));
});

// On the fake DOM: the page of README.md's "Long lists", with its state and update.
type Action =
  | { type: "scrolled"; top: number }
  | { type: "focused"; index: number }
  | { type: "step"; from: number; by: Step }
  | { type: "grabbed"; index: number };
type Step = number | "first" | "last";
const h = viewsOf<Action>();

interface S {
  readonly tracks: readonly number[];
  readonly top: number;
  readonly current: number;
  readonly asked: number;
  readonly grabbed: number;
}

const row = 48;
const height = 480;

// How far a key moves the focus: a page is the rows in view, less one.
const page = (_s: S) => Math.max(1, Math.floor(height / row) - 1);
const by = (key: string, s: S): Step | null =>
  ({
    ArrowDown: 1,
    ArrowUp: -1,
    PageDown: page(s),
    PageUp: -page(s),
    Home: "first",
    End: "last",
  } as const)[key] ?? null;

const list = (s: S): View<Action> =>
  h(
    "ul",
    {
      class: "tracks",
      on: {
        scroll: (e) => ({ type: "scrolled", top: e.currentTarget.scrollTop }),
      },
    },
    windowed(
      s.tracks,
      {
        top: s.top,
        height,
        row,
        overscan: 96,
        // Each row a key moves the focus to, and the one being dragged.
        keep: [
          0,
          s.current - page(s),
          s.current - 1,
          s.current,
          s.current + 1,
          s.current + page(s),
          s.tracks.length - 1,
          s.grabbed,
        ],
      },
      (t, i) =>
        h(
          "li",
          {
            key: t,
            tabindex: i === s.current ? "0" : "-1",
            keys: "own",
            "aria-posinset": i + 1,
            "aria-setsize": s.tracks.length,
            ...(i === s.current ? { focus: { when: s.asked } } : {}),
            on: {
              focusin: { type: "focused", index: i },
              keydown: (e) => {
                const step = by(e.key, s);
                return step === null
                  ? null
                  : { type: "step", from: i, by: step };
              },
            },
          },
          h("span", {
            class: "handle",
            capture: "pointer",
            on: { pointerdown: { type: "grabbed", index: i } },
          }),
          `Track ${t}`,
        ),
      (gap, before) =>
        h("li", {
          key: `gap ${before}`,
          class: "gap",
          "aria-hidden": "true",
          style: { "--height": `${gap}px` },
        }),
    ),
  );

function update(s: S, a: Action): S {
  const last = s.tracks.length - 1;
  switch (a.type) {
    case "scrolled":
      return { ...s, top: a.top };
    case "focused":
      return { ...s, current: a.index };
    case "grabbed":
      return { ...s, grabbed: a.index };
    case "step": {
      const to = a.by === "first"
        ? 0
        : a.by === "last"
        ? last
        : Math.max(0, Math.min(last, a.from + a.by));
      return { ...s, current: to, asked: s.asked + 1 };
    }
  }
}

function setup() {
  const doc = new FakeDocument();
  const root = doc.createElement("main");
  let s: S = { tracks: many, top: 0, current: 0, asked: 0, grabbed: -1 };
  const queue: Action[] = [];
  const render = renderer<Action>(root, doc, (a) => queue.push(a));
  // Each action as the app loop would take it: updated, then drawn once.
  const draw = () => {
    while (queue.length) s = update(s, queue.shift()!);
    render([list(s)]);
  };
  draw();
  const ul = root.all("ul")[0]!;
  ul.scrollHeight = many.length * row;
  ul.clientHeight = height;
  // What the browser does: scroll the list, and tell with `scroll`.
  const scroll = (top: number) => {
    ul.scrollTop = top;
    ul.fire("scroll");
    draw();
  };
  const lis = () => ul.children as FakeElement[];
  const byKey = (t: number) => lis().find((li) => li.text === `Track ${t}`)!;
  return { doc, ul, draw, scroll, lis, byKey, state: () => s };
}

const tracksIn = (lis: FakeElement[]) =>
  lis.filter((li) => li.getAttribute("class") !== "gap").map((li) =>
    Number(li.getAttribute("aria-posinset")) - 1
  );

Deno.test("the rows follow a scroll, and those in both windows keep their nodes", () => {
  const { scroll, lis, byKey } = setup();
  assert.deepEqual(tracksIn(lis()), [...range(0, 12), 99_999]);
  scroll(48 * 5);
  const kept = range(3, 12).map(byKey);
  scroll(48 * 8);
  assert.deepEqual(tracksIn(lis()), [0, 1, ...range(6, 20), 99_999]);
  assert.deepEqual(range(6, 12).map(byKey), kept.slice(3));
  for (const li of kept.slice(0, 3)) assert.ok(!li.connected);
});

Deno.test("gaps are hidden and hold the place of the rows left out", () => {
  const { scroll, lis } = setup();
  scroll(48 * 500);
  const gaps = lis().filter((li) => li.getAttribute("class") === "gap");
  for (const gap of gaps) assert.equal(gap.getAttribute("aria-hidden"), "true");
  assert.deepEqual(gaps.map((g) => g.style.getPropertyValue("--height")), [
    `${(9 - 2) * 48}px`,
    `${(498 - 10) * 48}px`,
    `${(99_999 - 512) * 48}px`,
  ]);
  const row = lis().find((li) => li.text === "Track 500")!;
  assert.equal(row.getAttribute("aria-posinset"), "501");
  assert.equal(row.getAttribute("aria-setsize"), "100000");
});

Deno.test("the focused row keeps its node and the focus while the window moves past it", () => {
  const { doc, scroll, draw, byKey } = setup();
  byKey(5).focus();
  draw();
  const focused = byKey(5);
  const calls = focused.focusCalls.length;
  for (const top of [48 * 1000, 48 * 90_000, 48 * 3, 48 * 50_000, 0]) {
    scroll(top);
    assert.equal(byKey(5), focused);
    assert.equal(doc.activeElement, focused);
  }
  assert.equal(focused.focusCalls.length, calls, "no focus calls");
});

Deno.test("End on 100k rows focuses the last, and the browser's scroll brings the window", () => {
  const { doc, ul, scroll, draw, byKey, lis } = setup();
  byKey(0).focus();
  draw();
  const last = byKey(99_999);
  doc.press("End");
  draw();
  assert.equal(byKey(99_999), last);
  assert.equal(doc.activeElement, last);
  assert.deepEqual(last.focusCalls, [{ preventScroll: true }]);
  assert.deepEqual(last.scrolls, [{ block: "nearest" }]);
  // The browser scrolls the row into view, at its offset, and tells.
  scroll(48 * 100_000 - height);
  assert.equal(ul.scrollTop, 48 * 100_000 - height);
  assert.deepEqual(tracksIn(lis()), [0, ...range(99_988, 100_000)]);
  assert.equal(doc.activeElement, last);
  // Up steps to the row before, which is kept too.
  doc.press("ArrowUp");
  draw();
  assert.equal(doc.activeElement, byKey(99_998));
});

// From a row far from the window, each key's target is drawn only because it is kept,
// so it exists before the draw that asks, and takes the focus.
for (
  const [key, target] of [
    ["Home", 0],
    ["PageUp", 50_005 - 9],
    ["PageDown", 50_005 + 9],
  ] as const
) {
  Deno.test(`${key} from far away focuses the kept row it moves to`, () => {
    const { doc, scroll, draw, byKey } = setup();
    scroll(48 * 50_000);
    byKey(50_005).focus();
    draw();
    scroll(48 * 1_000);
    const kept = byKey(target);
    assert.ok(kept, "drawn before the key");
    doc.press(key);
    draw();
    assert.equal(byKey(target), kept);
    assert.equal(doc.activeElement, kept);
    assert.deepEqual(kept.focusCalls, [{ preventScroll: true }]);
    assert.deepEqual(kept.scrolls, [{ block: "nearest" }]);
  });
}

Deno.test("a captured row keeps its capture while the window moves past it both ways", () => {
  const { doc, scroll, draw, byKey } = setup();
  scroll(48 * 500);
  const handle = byKey(505).children[0] as FakeElement;
  const lost: unknown[] = [];
  doc.addEventListener("lostpointercapture", (e) => lost.push(e), {
    capture: true,
  });
  handle.pointer("pointerdown", { pointerId: 7 });
  draw();
  assert.equal(handle.captured, 7);
  for (const top of [48 * 90_000, 0, 48 * 99_000, 48 * 505]) {
    scroll(top);
    assert.ok(handle.connected);
    assert.equal(handle.captured, 7);
  }
  assert.deepEqual(lost, []);
  handle.pointer("pointerup", { pointerId: 7 });
  assert.equal(lost.length, 1);
});

Deno.test("a list's scroll reads its scrollTop, and a row's place is a number", () => {
  const ul = h("ul", {
    on: {
      scroll: (e) => ({ type: "scrolled", top: e.currentTarget.scrollTop }),
    },
  });
  assert.equal(ul.tag, "ul");
  // @ts-expect-error a row's place is a number, as aria-setsize is
  h("li", { "aria-posinset": "1" });
  // @ts-expect-error an ol doesn't tell its scroll
  h("ol", { on: { scroll: { type: "scrolled", top: 0 } } });
});
