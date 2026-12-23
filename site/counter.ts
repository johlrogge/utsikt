// The loop: a state, the actions that change it, and a view of it. Each click gives an
// action, `update` makes the next state from it, and the view is drawn again.

import type { App } from "./app.js";
import { type View, viewsOf } from "./view.js";

type Action = { type: "added"; by: number } | { type: "reset" };

const h = viewsOf<Action>();

function update(count: number, action: Action): number {
  switch (action.type) {
    case "added":
      return count + action.by;
    case "reset":
      return 0;
  }
}

function view(count: number): View<Action>[] {
  return [
    h("p", { role: "status" }, `Count: ${count}`),
    h("button", {
      type: "button",
      on: { click: { type: "added", by: -1 } },
    }, "−1"),
    h("button", {
      type: "button",
      on: { click: { type: "added", by: 1 } },
    }, "+1"),
    h("button", { type: "button", on: { click: { type: "reset" } } }, "Reset"),
  ];
}

export const counter: App<number, Action, never, View<Action>[]> = {
  init: { state: 0, effects: [] },
  update: (count, action) => ({ state: update(count, action), effects: [] }),
  view,
};
