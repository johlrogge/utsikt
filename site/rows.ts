// Ten thousand rows, made from their index when `windowed` asks for them. It draws the
// rows near the visible part, the current one, and gaps for the rest. Up, Down, Home and
// End move the current row through the state, and the row owns its keys, so the page
// doesn't scroll as well.

import type { App } from "./app.js";
import { type View, viewsOf } from "./view.js";
import { type Rows, windowed } from "./windowed.js";

interface State {
  readonly current: number;
  /** Counted up by every step, so that the focus follows it. */
  readonly asked: number;
  /** The list's scrollTop. */
  readonly top: number;
}

type By = number | "first" | "last";

type Action =
  | { type: "step"; from: number; by: By }
  | { type: "focused"; index: number }
  | { type: "scrolled"; top: number };

const h = viewsOf<Action>();

const count = 10_000;
const row = 40; // px, the height of every row
const height = 7 * row;

/** No array of 10 000: a row is its index, made when it is drawn. */
const rows: Rows<number> = {
  length: count,
  slice: (start, end) =>
    Array.from({ length: end - start }, (_, k) => start + k),
};

const keys: Partial<Record<string, By>> = {
  ArrowDown: 1,
  ArrowUp: -1,
  Home: "first",
  End: "last",
};

function update(state: State, action: Action): State {
  switch (action.type) {
    case "step": {
      const { from, by } = action;
      const to = by === "first" ? 0 : by === "last" ? count - 1 : from + by;
      const current = Math.max(0, Math.min(count - 1, to));
      return { ...state, current, asked: state.asked + 1 };
    }
    case "focused":
      // The same state draws nothing.
      return action.index === state.current
        ? state
        : { ...state, current: action.index };
    case "scrolled":
      return { ...state, top: action.top };
  }
}

const item = ({ current, asked }: State) => (i: number): View<Action> =>
  h("li", {
    key: i,
    class: i === current ? "current" : "",
    tabindex: i === current ? "0" : "-1",
    "aria-posinset": i + 1,
    "aria-setsize": count,
    owns: ["keydown"],
    on: {
      focusin: { type: "focused", index: i },
      keydown: (e) => {
        const by = keys[e.key];
        return by === undefined ? null : { type: "step", from: i, by };
      },
    },
    ...(i === current ? { focus: { when: asked } } : {}),
  }, `Row ${i + 1}`);

const gap = (space: number, before: number): View<Action> =>
  h("li", {
    key: `gap ${before}`,
    class: "gap",
    "aria-hidden": "true",
    style: { "--height": `${space}px` },
  });

function view(state: State): View<Action>[] {
  const window = { top: state.top, height, row, overscan: 4 * row };
  return [
    h("p", {}, `Row ${state.current + 1} of ${count} is current.`),
    h("ul", {
      class: "rows",
      "aria-label": "Ten thousand rows",
      style: { "--row": `${row}px`, "--rows": `${height}px` },
      on: {
        scroll: (e) => ({ type: "scrolled", top: e.currentTarget.scrollTop }),
      },
    }, windowed(rows, { ...window, keep: [state.current] }, item(state), gap)),
  ];
}

export const tenThousand: App<State, Action, never, View<Action>[]> = {
  init: { state: { current: 0, asked: 0, top: 0 }, effects: [] },
  update: (state, action) => ({ state: update(state, action), effects: [] }),
  view,
};
