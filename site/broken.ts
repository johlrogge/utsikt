// Break the view. "Break" points past the last word, where the view throws. The host's
// `report` gets the error, the last good screen stays and its buttons still work, and
// the next action that gives a state the view can draw puts the page right.

import type { App } from "./app.js";
import { type View, viewsOf } from "./view.js";

interface State {
  readonly words: readonly string[];
  readonly at: number;
}

type Action = { type: "next" } | { type: "broke" } | { type: "fixed" };

const h = viewsOf<Action>();

function update(state: State, action: Action): State {
  switch (action.type) {
    case "next":
      return { ...state, at: (state.at + 1) % state.words.length };
    case "broke":
      return { ...state, at: state.words.length };
    case "fixed":
      return { ...state, at: 0 };
  }
}

function view({ words, at }: State): View<Action>[] {
  const word = words[at];
  if (word === undefined) throw new Error(`there is no word ${at + 1}`);
  return [
    h("p", {}, `Word ${at + 1} of ${words.length}: ${word}`),
    h("button", { type: "button", on: { click: { type: "next" } } }, "Next"),
    h("button", { type: "button", on: { click: { type: "broke" } } }, "Break"),
    h("button", { type: "button", on: { click: { type: "fixed" } } }, "Fix"),
  ];
}

export const broken: App<State, Action, never, View<Action>[]> = {
  init: { state: { words: ["state", "view", "action"], at: 0 }, effects: [] },
  update: (state, action) => ({ state: update(state, action), effects: [] }),
  view,
};
