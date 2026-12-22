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

This is `lines.ts`, with utsikt's files next to it, [copied into the project](#use-it-in-a-project). Each `.ts` file is compiled to a `.js` file on its own, without a bundler.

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

If `update` or `page` throws, the page keeps its last good state and screen, and tries again on the next action. The error goes to the host's `report`, if it has one, or else to `console.error`.

## Use it in a project

A project has its own copy of utsikt's files, at a tag, and commits it. Run this in the project's git repo. `<utsikt>` is a clone of utsikt that has the tag, and `<dir>` is an existing directory, where `src` and `tests` are made if they are missing:

```sh
just --justfile <utsikt>/justfile install v0.2.0 <dir>
```

To use other directories than `src` and `tests`, name them after `<dir>`, first the one for the sources and then the one for `dom.ts`. They are relative to `<dir>`, and can be several levels deep:

```sh
just --justfile <utsikt>/justfile install v0.2.0 . static/js/ui tests-js/ui
```

It copies `src/*.ts`, and `tests/dom.ts`, the in-memory DOM for the project's own tests. The first line of each copy says which version it is. The recipe never touches a file without that line, and it stops before changing anything if a copy has uncommitted changes.

The first time, the project also needs:

- **For deno:** the `lib`, `unstable` and `lint` settings from utsikt's `deno.json`. They let `./view.js` find `view.ts`, and give the types of the DOM. The strict compiler options there are optional.
- **For the browser:** a step that compiles each file, such as `esbuild src/*.ts --outdir=<served directory>`. Browsers need `Map.groupBy`, so Safari 17.4, Chrome 117 or Firefox 119, or later.
- **For the next update:** a line in its `CLAUDE.md` or `README.md` with the full install command, the path of `<utsikt>` and the directories included. The copies point to `UPDATING.md` there, but can't know the path.

After that, [UPDATING.md](UPDATING.md) tells how to update the copy, find local edits in it and go back, and what each release changes.

The compiled files are served flat, from one directory, so `src` stays flat too.
