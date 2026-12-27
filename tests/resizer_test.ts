import assert from "node:assert/strict";
import { renderer } from "../src/reconcile.ts";
import { type View, viewsOf } from "../src/view.ts";
import { FakeDocument } from "./dom.ts";

// The column resizer of README.md, with its state and update.
type Action =
  | { type: "resizeBegan"; pointerId: number; x: number }
  | { type: "resizeMoved"; pointerId: number; x: number }
  | { type: "resizeEnded"; pointerId: number }
  | { type: "stepped"; by: number }
  | { type: "resized"; width: number };
const h = viewsOf<Action>();

interface Resize {
  pointerId: number;
  startX: number;
  startWidth: number;
}
interface S {
  width: number;
  resize: Resize | null;
  tracks: { id: string; title: string; artist: string }[];
}

const min = 80;
const max = 400;
const step = 10;
const clamp = (width: number) => Math.min(max, Math.max(min, width));

/** What each key does to the width; other keys keep their default. */
const keyed: Record<string, Action> = {
  ArrowLeft: { type: "stepped", by: -step },
  ArrowRight: { type: "stepped", by: step },
  Home: { type: "resized", width: min },
  End: { type: "resized", width: max },
};

const tracks = (s: S): View<Action> =>
  h(
    "div",
    { class: "tracks", style: { "--col-title": `${s.width}px` } },
    h(
      "div",
      { class: "head" },
      h("span", { id: "title-head" }, "Title"),
      resizer(s),
      h("span", {}, "Artist"),
    ),
    h(
      "ul",
      {},
      s.tracks.map((t) =>
        h(
          "li",
          { key: t.id },
          h("span", {}, t.title),
          h("span", {}, t.artist),
        )
      ),
    ),
  );

function resizer(s: S): View<Action> {
  const ended = ({ pointerId }: PointerEvent): Action => ({
    type: "resizeEnded",
    pointerId,
  });
  return h("div", {
    class: "resizer",
    role: "separator",
    "aria-orientation": "vertical",
    "aria-labelledby": "title-head",
    "aria-valuenow": s.width,
    "aria-valuemin": min,
    "aria-valuemax": max,
    tabindex: "0",
    capture: "pointer",
    owns: ["keydown"],
    on: {
      pointerdown: ({ button, pointerId, clientX: x }) =>
        s.resize || button !== 0 ? null : { type: "resizeBegan", pointerId, x },
      // Only the resize's pointer moves it: a hover, or another pointer, gives nothing
      // and so captures nothing.
      pointermove: ({ pointerId, clientX: x }) =>
        s.resize?.pointerId === pointerId
          ? { type: "resizeMoved", pointerId, x }
          : null,
      pointerup: ended,
      pointercancel: ended,
      lostpointercapture: ended,
      keydown: ({ key }) => keyed[key] ?? null,
    },
  });
}

/** Every width, from the pointer and the keys alike, is clamped here. */
const sized = (s: S, width: number): S => ({ ...s, width: clamp(width) });

function update(s: S, a: Action): S {
  switch (a.type) {
    case "resized":
      return sized(s, a.width);
    case "stepped":
      return sized(s, s.width + a.by);
    case "resizeBegan": {
      const resize = {
        pointerId: a.pointerId,
        startX: a.x,
        startWidth: s.width,
      };
      return s.resize ? s : { ...s, resize };
    }
  }
  // Only the pointer that began the resize moves or ends it.
  const { resize } = s;
  if (resize?.pointerId !== a.pointerId) return s;
  switch (a.type) {
    case "resizeMoved":
      return sized(s, resize.startWidth + a.x - resize.startX);
    case "resizeEnded":
      return { ...s, resize: null };
  }
}

// Each action draws at once, or, `later`, at the next `flush`, as a browser's frame does.
function resizing(later = false) {
  const doc = new FakeDocument();
  const root = doc.createElement("main");
  let state: S = {
    width: 200,
    resize: null,
    tracks: [{ id: "a", title: "Blue in Green", artist: "Miles Davis" }],
  };
  let draws = 0;
  const queued: (() => void)[] = [];
  const flush = () => queued.splice(0).forEach((draw) => draw());
  const draw = renderer<Action>(root, doc, (action) => {
    state = update(state, action);
    draws++;
    queued.push(() => draw([tracks(state)]));
    if (!later) flush();
  });
  draw([tracks(state)]);
  const [list, , handle] = root.all("div");
  return {
    doc,
    list: list!,
    handle: handle!,
    state: () => state,
    draws: () => draws,
    flush,
    width: () => list!.style.getPropertyValue("--col-title"),
  };
}

Deno.test("the resizer is a separator that tells its width", () => {
  const { handle, width } = resizing();
  assert.equal(handle.getAttribute("class"), "resizer");
  assert.equal(handle.getAttribute("role"), "separator");
  assert.equal(handle.getAttribute("aria-orientation"), "vertical");
  assert.equal(handle.getAttribute("aria-labelledby"), "title-head");
  assert.equal(handle.getAttribute("aria-valuenow"), "200");
  assert.equal(handle.getAttribute("aria-valuemin"), "80");
  assert.equal(handle.getAttribute("aria-valuemax"), "400");
  assert.equal(handle.getAttribute("tabindex"), "0");
  assert.equal(width(), "200px");
});

Deno.test("a drag on the resizer changes the width, clamped at min and max", () => {
  const { doc, handle, state, width } = resizing();
  handle.pointer("pointerdown", { clientX: 500 });
  assert.equal(doc.pointers.get(1), handle, "the press captures the pointer");
  handle.pointer("pointermove", { clientX: 530 });
  assert.equal(width(), "230px");
  assert.equal(handle.getAttribute("aria-valuenow"), "230");
  handle.pointer("pointermove", { clientX: 1000 });
  assert.equal(width(), "400px", "clamped at max");
  handle.pointer("pointermove", { clientX: 0 });
  assert.equal(width(), "80px", "clamped at min");
  handle.pointer("pointermove", { clientX: 450 });
  handle.pointer("pointerup", { clientX: 450 });
  assert.equal(state().resize, null, "the release ends it");
  assert.equal(width(), "150px");
  handle.pointer("pointermove", { clientX: 600 });
  assert.equal(width(), "150px", "a move after the end changes nothing");
});

Deno.test("a press that isn't the main button does nothing", () => {
  const { doc, handle, state, draws, width } = resizing();
  handle.pointer("pointerdown", { clientX: 500, button: 2 });
  assert.equal(doc.pointers.get(1), null, "nothing captured");
  handle.pointer("pointermove", { clientX: 560, button: 2 });
  assert.equal(state().resize, null);
  assert.equal(width(), "200px");
  assert.equal(draws(), 0, "a hover or a move without a resize gives nothing");
});

Deno.test("a lost capture, or a cancel, ends the drag where it is", () => {
  const { doc, handle, state, width } = resizing();
  handle.pointer("pointerdown", { clientX: 500 });
  handle.pointer("pointermove", { clientX: 520 });
  doc.dispatch(handle, "lostpointercapture", { pointerId: 1 });
  assert.equal(state().resize, null);
  handle.pointer("pointermove", { clientX: 600 });
  assert.equal(
    width(),
    "220px",
    "a move after the lost capture changes nothing",
  );

  handle.pointer("pointerdown", { clientX: 500 });
  handle.pointer("pointermove", { clientX: 510 });
  handle.pointer("pointercancel", { clientX: 510 });
  assert.equal(state().resize, null);
  assert.equal(width(), "230px");
});

Deno.test("another pointer neither moves nor ends the drag", () => {
  const { doc, handle, state, width } = resizing();
  handle.pointer("pointerdown", { clientX: 500 });
  handle.pointer("pointerdown", { clientX: 100, pointerId: 2 });
  handle.pointer("pointermove", { clientX: 100, pointerId: 2 });
  assert.equal(doc.pointers.get(2), null, "the second pointer isn't captured");
  handle.pointer("pointerup", { clientX: 100, pointerId: 2 });
  assert.equal(state().resize?.pointerId, 1);
  assert.equal(width(), "200px");
});

Deno.test("keys step the width, and Home and End go to min and max", () => {
  const { doc, handle, width } = resizing();
  handle.focus();
  assert.equal(doc.press("ArrowRight").defaultPrevented, true);
  assert.equal(width(), "210px");
  assert.equal(handle.getAttribute("aria-valuenow"), "210");
  doc.press("ArrowLeft");
  doc.press("ArrowLeft");
  assert.equal(width(), "190px");
  assert.equal(doc.press("End").defaultPrevented, true);
  assert.equal(width(), "400px");
  doc.press("ArrowRight");
  assert.equal(width(), "400px", "clamped at max");
  doc.press("Home");
  assert.equal(width(), "80px");
  doc.press("ArrowLeft");
  assert.equal(width(), "80px", "clamped at min");
  assert.equal(
    doc.press("Tab").defaultPrevented,
    false,
    "another key keeps its default",
  );
});

Deno.test("a held key steps from the state, even before the next draw", () => {
  const { doc, handle, flush, width } = resizing(true);
  handle.focus();
  doc.press("ArrowRight");
  doc.press("ArrowRight");
  doc.press("ArrowRight");
  flush();
  assert.equal(width(), "230px", "no step is lost");
  doc.press("End");
  doc.press("ArrowRight");
  flush();
  assert.equal(width(), "400px", "clamped at max");
});

export function separatorAttrs(): void {
  // @ts-expect-error aria-valuenow is a number
  h("div", { "aria-valuenow": "1" });
  // @ts-expect-error an orientation is vertical or horizontal
  h("div", { "aria-orientation": "diagonal" });
  // @ts-expect-error a list item is no separator that moves
  h("li", { "aria-valuenow": 1 });
}
