# utsikt

A tiny, typed view layer for web pages, in TypeScript. Views are plain data, drawn top-down from one state, and events give actions that make the next state.

## A small page

A list that you add lines to. The HTML has an element to draw in, and loads the compiled script as a module:

```html
<!DOCTYPE html>
<title>Lines</title>
<main id="app"></main>
<script type="module" src="lines.js"></script>
```

This is `lines.ts`, with utsikt's files next to it. Each `.ts` file is compiled to a `.js` file on its own, without a bundler.

```ts
import { start, type Step } from "./app.js";
import { renderer } from "./reconcile.js";
import { type View, viewsOf } from "./view.js";

interface State {
  readonly draft: string;
  readonly lines: readonly string[];
}

type Action =
  | { type: "typed"; text: string }
  | { type: "added" };

const init: Step<State, never> = {
  state: { draft: "", lines: [] },
  effects: [],
};

function update(state: State, action: Action): Step<State, never> {
  switch (action.type) {
    case "typed":
      return { state: { ...state, draft: action.text }, effects: [] };
    case "added":
      if (state.draft === "") return { state, effects: [] };
      return {
        state: { draft: "", lines: [...state.lines, state.draft] },
        effects: [],
      };
  }
}

const h = viewsOf<Action>();

function page({ draft, lines }: State): View<Action>[] {
  return [
    h("label", { for: "line" }, "New line"),
    h("input", {
      id: "line",
      name: "line",
      value: draft,
      on: { input: (e) => ({ type: "typed", text: e.currentTarget.value }) },
    }),
    h("button", {
      type: "button",
      on: { click: { type: "added" } },
    }, "Add"),
    h("ul", {}, lines.map((line, i) => h("li", { key: i }, line))),
  ];
}

const root = document.getElementById("app")!;

start({ init, update, view: page }, {
  mount: (dispatch) => renderer(root, document, dispatch),
  run: () => {}, // This page has no effects.
  schedule: (draw) => requestAnimationFrame(draw),
});
```

`update` and `page` are pure functions, so they can be tested without a browser. Work such as fetching goes in `effects`, as data, and `run` performs it.
