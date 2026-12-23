// A dialog and a menu, as state. The view marks each as an overlay, with the action that
// closes it. utsikt does the rest: Esc closes the top one, Tab stays in the dialog, a
// click outside closes the menu, and the focus goes back to the button that opened it.

import type { App } from "./app.js";
import { type View, viewsOf } from "./view.js";

interface State {
  readonly open: "none" | "confirm" | "menu";
  readonly said: string;
}

type Action =
  | { type: "asked" }
  | { type: "menued" }
  | { type: "closed" }
  | { type: "chose"; what: string };

const h = viewsOf<Action>();

// Closing twice is the same as once: a click on More gives "menued" and then "closed".
function update(state: State, action: Action): State {
  switch (action.type) {
    case "asked":
      return { ...state, open: "confirm" };
    case "menued":
      return { ...state, open: "menu" };
    case "closed":
      return { ...state, open: "none" };
    case "chose":
      return { open: "none", said: `Chose ${action.what}.` };
  }
}

function view({ open, said }: State): View<Action>[] {
  const button = (text: string, action: Action) =>
    h("button", { type: "button", on: { click: action } }, text);
  const item = (what: string) =>
    h("button", {
      type: "button",
      role: "menuitem",
      on: { click: { type: "chose", what } },
    }, what);
  return [h(
    "div",
    {},
    h("p", { role: "status" }, said),
    button("Update all…", { type: "asked" }),
    button("More", { type: "menued" }),
    open === "menu"
      ? h(
        "div",
        {
          role: "menu",
          class: "menu",
          overlay: { kind: "menu", close: { type: "closed" } },
        },
        item("Rename"),
        item("Delete"),
      )
      : null,
    open === "confirm"
      ? h(
        "div",
        {
          role: "alertdialog",
          "aria-modal": "true",
          "aria-labelledby": "confirm-title",
          class: "dialog",
          overlay: { kind: "modal", close: { type: "closed" } },
        },
        h("h2", { id: "confirm-title" }, "Update all modules?"),
        button("Cancel", { type: "closed" }),
        button("Update all", { type: "chose", what: "Update all" }),
      )
      : null,
  )];
}

export const confirm: App<State, Action, never, View<Action>[]> = {
  init: { state: { open: "none", said: "Nothing yet." }, effects: [] },
  update: (state, action) => ({ state: update(state, action), effects: [] }),
  view,
};
