// A list. Mod+Enter, Ctrl or Cmd, adds the text as a line. Each line has a button that
// removes it; when that button has the focus, the focus goes to the nearest line's.

import type { App } from "./app.js";
import { onKey } from "./keys.js";
import { type View, viewsOf } from "./view.js";

interface Line {
  readonly id: number;
  readonly text: string;
}

interface State {
  readonly draft: string;
  readonly lines: readonly Line[];
  readonly next: number;
}

type Action =
  | { type: "typed"; text: string }
  | { type: "added" }
  | { type: "removed"; id: number };

const h = viewsOf<Action>();

const first = ["Tab to a Remove button", "press Enter", "and the focus stays"];

function update(state: State, action: Action): State {
  switch (action.type) {
    case "typed":
      return { ...state, draft: action.text };
    case "added": {
      const text = state.draft.trim();
      if (text === "") return state;
      const line = { id: state.next, text };
      return { draft: "", lines: [...state.lines, line], next: state.next + 1 };
    }
    case "removed":
      return {
        ...state,
        lines: state.lines.filter((line) => line.id !== action.id),
      };
  }
}

function view({ draft, lines }: State): View<Action>[] {
  return [
    h("label", { for: "lines-draft" }, "New line, added with Mod+Enter"),
    h("textarea", {
      id: "lines-draft",
      name: "draft",
      value: draft,
      rows: 2,
      on: {
        input: (e) => ({ type: "typed", text: e.currentTarget.value }),
        keydown: onKey<Action>({ "Mod+Enter": { type: "added" } }),
      },
    }),
    h(
      "ul",
      {},
      lines.map(({ id, text }) =>
        h(
          "li",
          { key: id },
          h("span", {}, text),
          " ",
          h("button", {
            type: "button",
            "aria-label": `Remove ${text}`,
            on: { click: { type: "removed", id } },
          }, "Remove"),
        )
      ),
    ),
  ];
}

export const lines: App<State, Action, never, View<Action>[]> = {
  init: {
    state: {
      draft: "",
      lines: first.map((text, id) => ({ id, text })),
      next: first.length,
    },
    effects: [],
  },
  update: (state, action) => ({ state: update(state, action), effects: [] }),
  view,
};
