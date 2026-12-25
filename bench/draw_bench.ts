// A redraw of a list with one row changed, with plain rows and with `memo` rows, on the
// fake DOM of the tests: what the reconciler costs, not what a browser's layout does.

import { renderer } from "../src/reconcile.ts";
import { memo, type View, viewsOf } from "../src/view.ts";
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
