# utsikt

![utsikt: a mountain and a sun in a frame, over three bands of water](site/logo.jpg)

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

## Dialogs and menus

The page's state says what is open, and the view marks the element with `overlay`, on a `div` or a `section`, with the action that closes it:

```ts
s.confirming
  ? h(
    "div",
    {
      role: "alertdialog",
      "aria-modal": "true",
      "aria-labelledby": "ua-t",
      overlay: { kind: "modal", close: { type: "cancelled" } },
    },
    h("h2", { id: "ua-t" }, "Update all modules?"),
    h("button", { type: "button", on: { click: { type: "cancelled" } } }, "Cancel"),
    h("button", { type: "button", on: { click: { type: "confirmed" } } }, "Update all"),
  )
  : null;
```

When the view has it, utsikt:

- gives the focus to the first element in it that can have it, so put Cancel first; with nothing enabled in it, as in a menu that says "Loading…", give the overlay `tabindex: "-1"` and it has the focus itself;
- gives the `close` action on Esc, for the top overlay only, unless a field inside it already turned that Esc into an action;
- in a `modal`, keeps Tab and Shift+Tab inside, and ignores the events of the page behind it;
- in a `menu`, gives `close` on a click outside it: right after the action of the element clicked, or at once when it has none, so a page that stops the click, as a drag handle may, doesn't keep the menu open;
- when the view leaves it out, gives the focus back to the element that had it when it opened, if the focus was inside.

A click on the button that opens a menu comes before the click outside, so closing must be safe to do twice. utsikt hears Esc last, at the document, and doesn't stop it: a listener of the page that must not act on it ignores Esc while its state has an overlay open. The renderer listens on the document only while an overlay is open, so a page that you drop leaves nothing behind; draw it empty first if an overlay may be open. How an overlay looks, and its backdrop, belong to the page's CSS; utsikt draws none.

### Placing a menu

utsikt runs no code on nodes, so it doesn't place a menu. The state knows which element opened it, so the view gives that element a class, and CSS anchor positioning puts the menu next to it:

```ts
h("button", {
  type: "button",
  class: s.menuFor === track.id ? "opening" : "",
  on: { click: { type: "menuOpened", id: track.id } },
}, "More");
```

```css
.opening { anchor-name: --menu; }
[role="menu"] {
  position: fixed;
  position-anchor: --menu;
  position-area: block-end span-inline-end;
  position-try-fallbacks: flip-block;
}
```

Only one menu is open at a time, so one anchor name will do. It needs Chrome 125, Safari 26 or Firefox 147.

## Values for the CSS

The look belongs to the page's CSS, so `style` takes custom properties only: values for the CSS to read, set with `style.setProperty`, so a value can't add a property of its own. A name without `--`, or a value the browser can't parse, such as a `;` outside quotes, throws. utsikt reads the value back to know, so a browser that keeps a value in another form than it was given, as an old WebKit may with comments or escapes in it, would throw too; keep values plain. A cover with a placeholder worked out from the recording:

```ts
h("div", {
  class: "cover",
  "aria-hidden": "true",
  style: { "--hue": String(hueOf(r.name)) },
}, r.cover ? h("img", { src: r.cover, alt: "", on: { error: { type: "coverFailed", id: r.id } } }) : null);
```

```css
.cover { background: hsl(var(--hue) 40% 30%); }
```

## Forms

A `form` needs a `submit` action, and utsikt always prevents its default, so Enter saves and the page never loads. The browser checks `required` and `pattern` before it submits:

```ts
h(
  "form",
  { on: { submit: { type: "save" } } },
  h("input", {
    type: "text",
    name: "user",
    value: s.user,
    required: "required",
    autocomplete: "username",
    on: { input: (e) => ({ type: "typed", text: e.currentTarget.value }) },
  }),
  h("input", {
    key: s.uploads,
    type: "file",
    name: "cookies",
    accept: ".txt",
    on: { change: (e) => ({ type: "chose", files: [...e.currentTarget.files ?? []] }) },
  }),
  h("button", { type: "submit" }, "Save"),
);
```

An attribute that is on or off takes two words, never `true` and `false`: its own name for on, and a word for off. `disabled` is `"disabled"` or `"enabled"`, `readonly` is `"readonly"` or `"editable"`, `required` is `"required"` or `"optional"`, `multiple` is `"multiple"` or `"single"`, and `open` on `details` is `"open"` or `"closed"`.

A field or a button that the view marks with `focus: "on-create"` takes the focus when a draw creates it, and with `"select-on-create"` its text is selected too, as for a "Restore as…" field that opens with the old name in it. A draw that keeps it leaves the focus alone, and if one draw creates several, the last one has it. Text fields give `blur` when the focus leaves them, which may be during a draw that moves the focus; a field that a draw removes gives none in `tests/dom.ts`, while a browser may give one in the middle of the draw, so a host should draw after `dispatch` returns, as `start()` does, not inside it. Each draw moves the focus at most once: to a created element, else to a new overlay's first one, else back after a removal.

A file field has no `value`, since browsers throw on writing one. To clear its choice after a save, change its `key`, here a count of uploads in the state: the field is made anew.

## Size and visibility

`watch` tells the page, as actions, how big an element is and when it comes into view, from one ResizeObserver and one IntersectionObserver that the renderer makes on first use. `resized` gets the size of the content box when the element is first observed and on every change, and may give `null`. A list that shows as many columns as fit:

```ts
h("ul", {
  class: "tracks",
  watch: { resized: ({ width }) => ({ type: "fits", columns: Math.floor(width / 160) }) },
}, rows);
```

`shown` comes when the element comes into view, and when it is first observed in view, not when it leaves. A line that stays in view gives it again only as a new node, so a load-more line takes the page count as its `key`:

```ts
h("p", {
  key: s.pages,
  class: "more",
  watch: { shown: { type: "more", page: s.pages + 1 } },
}, "Loading…");
```

An element is observed while its view has the field, so one that is removed, or a page drawn empty, leaves nothing observed. A `shown` that the view drops and puts back is observed anew, so it comes again if the element is in view. A `HostDocument` may give its own `observers`, as `tests/dom.ts` does: there `doc.resize(el, size)`, `doc.show(el)` and `doc.deliver()` play the browser's part, and a newly observed element tells its `size` and `inView` at the next of them.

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
