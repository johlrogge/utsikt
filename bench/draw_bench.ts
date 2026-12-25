// A redraw of a list with one row changed, with plain rows and with `memo` rows, and a
// scroll step of a windowed list, on the fake DOM of the tests: what the reconciler
// costs, not what a browser's layout does.

import { renderer } from "../src/reconcile.ts";
import { memo, type View, viewsOf } from "../src/view.ts";
import { windowed } from "../src/windowed.ts";
import { FakeDocument } from "../tests/dom.ts";

type Action = { type: "liked"; id: number };
const h = viewsOf<Action>();

interface Track {
  readonly id: number;
  readonly title: string;
  readonly artist: string;
  readonly liked: boolean;
}

const row = (t: Track) =>
  h(
    "li",
    { class: t.liked ? "liked" : "", tabindex: "-1" },
    h("span", { class: "title" }, t.title),
    h("span", { class: "artist" }, t.artist),
    h("button", {
      type: "button",
      "aria-pressed": `${t.liked}`,
      on: { click: { type: "liked", id: t.id } },
    }, "Like"),
  );

const content = (t: Track) => h("div", {}, ...row(t).children);

const plain = (tracks: readonly Track[]): View<Action> =>
  h("ul", {}, tracks.map(row));

const memoized = (tracks: readonly Track[]): View<Action> =>
  h("ul", {}, tracks.map((t) => memo("li", t.id, row, t)));

// Two states that differ in the middle row, the others the same objects, drawn in turn.
function bench(name: string, list: (tracks: readonly Track[]) => View<Action>) {
  for (const size of [60, 1_000, 10_000]) {
    const tracks = Array.from({ length: size }, (_, id) => ({
      id,
      title: `Track ${id}`,
      artist: `Artist ${id % 50}`,
      liked: false,
    }));
    const middle = size >> 1;
    const states = [
      tracks,
      tracks.with(middle, { ...tracks[middle]!, liked: true }),
    ];
    const doc = new FakeDocument();
    const render = renderer<Action>(doc.createElement("main"), doc, () => {});
    render([list(tracks)]);
    let i = 0;
    Deno.bench(`${name}, ${size} rows`, {
      group: `${size}`,
      baseline: name === "plain",
    }, () => {
      render([list(states[++i % 2]!)]);
    });
  }
}

bench("plain", plain);
bench("memo", memoized);

// 100k rows drawn in part, scrolled by one row at a time, there and back.
{
  const tracks = Array.from({ length: 100_000 }, (_, id) => ({
    id,
    title: `Track ${id}`,
    artist: `Artist ${id % 50}`,
    liked: false,
  }));
  const list = (top: number): View<Action> =>
    h(
      "ul",
      {},
      windowed(
        tracks,
        { top, height: 960, row: 48, overscan: 240, keep: [0] },
        // As README.md advises: memo on the row's content, inside the li.
        (t, i) =>
          h(
            "li",
            {
              key: t.id,
              "aria-posinset": i + 1,
              "aria-setsize": tracks.length,
            },
            memo("div", t.id, content, t),
          ),
        (height, before) =>
          h("li", {
            key: `gap ${before}`,
            "aria-hidden": "true",
            style: { "--height": `${height}px` },
          }),
      ),
    );
  const doc = new FakeDocument();
  const render = renderer<Action>(doc.createElement("main"), doc, () => {});
  const middle = 48 * 50_000;
  render([list(middle)]);
  let i = 0;
  Deno.bench("windowed memo, 100k rows, one scroll step", {
    group: "windowed",
  }, () => {
    render([list(middle + 48 * (++i % 2))]);
  });
}
