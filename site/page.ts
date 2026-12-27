// The site's own page: an utsikt app, with each example a small app of its own, drawn
// in an element that the page makes. What an example throws is shown by the page, in a
// line under the example, until the example draws again.

import { start } from "./app.js";
import { broken } from "./broken.js";
import { confirm } from "./confirm.js";
import { counter } from "./counter.js";
import { api, type Module, sources } from "./data.js";
import type { Frames } from "./frame.js";
import { mount, type Place } from "./host.js";
import { lines } from "./lines.js";
import { type HostDocument, type HostElement, renderer } from "./reconcile.js";
import { type View, viewsOf } from "./view.js";
import { sine } from "./wave.js";

interface State {
  /** What each example last threw, by its id, until it draws again. */
  readonly failures: Readonly<Record<string, string>>;
}

type Action =
  | { type: "failed"; example: string; error: string }
  | { type: "drew"; example: string };

const h = viewsOf<Action>();

interface Example {
  readonly id: string;
  readonly title: string;
  readonly about: string;
  /** The example's file, whose text is shown. */
  readonly file: string;
  readonly mount: (place: Place) => void;
}

const examples: readonly Example[] = [
  {
    id: "counter",
    title: "A counter",
    about: "The loop, and nothing else.",
    file: "counter.ts",
    mount: (place) => mount(counter, place),
  },
  {
    id: "lines",
    title: "A list",
    about:
      "Type a line and press Ctrl+Enter, or Cmd+Enter. Then tab to a Remove button " +
      "and press Enter: the line goes, and the focus goes to its neighbour, not to " +
      "the top of the page.",
    file: "lines.ts",
    mount: (place) => mount(lines, place),
  },
  {
    id: "broken",
    title: "Break the view",
    about: "Press Break, then try the buttons on the screen that stayed.",
    file: "broken.ts",
    mount: (place) => mount(broken, place),
  },
  {
    id: "confirm",
    title: "A dialog and a menu",
    about:
      "Press Update all… and Tab around: the focus stays in the dialog. Esc or " +
      "Cancel closes it, and the focus goes back to the button. Open More, and " +
      "click anywhere outside it to close it.",
    file: "confirm.ts",
    mount: (place) => mount(confirm, place),
  },
  {
    id: "wave",
    title: "A canvas",
    about:
      "Press More or Fewer, or make the window narrower: the wave is painted again.",
    file: "wave.ts",
    mount: (place) => mount(sine, place),
  },
];

const sections = [
  { id: "what", title: "What it is" },
  { id: "model", title: "The model" },
  { id: "examples", title: "Examples" },
  { id: "start", title: "Getting started" },
  { id: "api", title: "API" },
] as const;

type Id = (typeof sections)[number]["id"];

function update(state: State, action: Action): State {
  const { [action.example]: _, ...others } = state.failures;
  switch (action.type) {
    case "failed":
      return { failures: { ...others, [action.example]: action.error } };
    case "drew":
      return { failures: others };
  }
}

const code = (text: string): View<Action> => h("pre", {}, h("code", {}, text));

function section(
  id: Id,
  ...children: (View<Action> | readonly View<Action>[])[]
): View<Action> {
  const { title } = sections.find((s) => s.id === id)!;
  return h("section", { id, key: id }, h("h2", {}, title), ...children);
}

function view(state: State): View<Action>[] {
  return [
    h(
      "header",
      {},
      h("h1", {}, h("img", { src: "logo.png", alt: "utsikt" })),
      h(
        "p",
        {},
        "A tiny, typed view layer for web pages. This page is made with it.",
      ),
      h(
        "ul",
        { class: "toc", "aria-label": "Contents" },
        sections.map(({ id, title }) =>
          h("li", { key: id }, h("a", { href: `#${id}` }, title))
        ),
      ),
    ),
    what(),
    model(),
    section(
      "examples",
      h(
        "p",
        {},
        "Each example is its own small app, drawn in its own box. They all run in " +
          "the same host:",
      ),
      code(sources["host.ts"] ?? ""),
      examples.map((example) => demo(example, state.failures[example.id])),
    ),
    started(),
    section("api", api.map(module)),
  ];
}

function what(): View<Action> {
  const is: readonly (readonly [string, string])[] = [
    [
      "Tiny.",
      " You can read all of it in one sitting. A page that needs more writes it.",
    ],
    [
      "Views are data.",
      " Plain typed functions from state to a tree of objects.",
    ],
    [
      "One direction.",
      " State, view, action, new state. Nothing changes behind the page's back.",
    ],
    [
      "Consistency from the core.",
      " Focus, typed text and keys behave the same on every page; how a page looks is its own.",
    ],
  ];
  return section(
    "what",
    h(
      "ul",
      {},
      is.map(([name, rest]) => h("li", {}, h("strong", {}, name), rest)),
    ),
    h(
      "p",
      {},
      "It is not an npm package, and needs no bundler. It has no JSX and no " +
        "templates in strings, no big collection of components, and it does not " +
        "run on the server.",
    ),
  );
}

function model(): View<Action> {
  const button = viewsOf<{ type: "added" }>()("button", {
    type: "button",
    on: { click: { type: "added" } },
  }, "Add");
  return section(
    "model",
    h(
      "p",
      {},
      "The page has one state. ",
      h("code", {}, "view"),
      " draws it, an event gives an action, and ",
      h("code", {}, "update"),
      " makes the next state from the action. Both are pure functions.",
    ),
    h(
      "p",
      {},
      "A view is plain data, made by a typed ",
      h("code", {}, "h"),
      " from ",
      h("code", {}, "viewsOf<Action>()"),
      ". A wrong tag, attribute or action is a type error. This button:",
    ),
    code(
      'h("button", { type: "button", on: { click: { type: "added" } } }, "Add")',
    ),
    h("p", {}, "is this data:"),
    code(JSON.stringify(button, null, 2)),
    h(
      "p",
      {},
      h("code", {}, "renderer"),
      " makes the nodes match the views. It keeps the nodes it can, so the focus " +
        "and what was typed stay, and when it removes the node with the focus, the " +
        "focus goes to a neighbour.",
    ),
    h(
      "p",
      {},
      "Work such as fetching is an effect: data, in the step that ",
      h("code", {}, "update"),
      " returns, which the host's ",
      h("code", {}, "run"),
      " performs. What ",
      h("code", {}, "update"),
      " or ",
      h("code", {}, "view"),
      " throws goes to the host's ",
      h("code", {}, "report"),
      ", and the last good state and screen stay.",
    ),
  );
}

function demo(example: Example, failure: string | undefined): View<Action> {
  return h(
    "article",
    { key: example.id },
    h("h3", {}, example.title),
    h("p", {}, example.about),
    h("div", { id: `${example.id}-demo`, class: "demo", key: "demo" }),
    failure === undefined
      ? null
      : h("p", { role: "alert", key: "failure" }, `report got ${failure}`),
    h("p", {}, h("code", {}, example.file)),
    code(sources[example.file] ?? ""),
  );
}

function started(): View<Action> {
  return section(
    "start",
    h(
      "p",
      {},
      "Copy utsikt into the project at a tag, from a clone of utsikt. The copy is " +
        "committed with the project:",
    ),
    code("just --justfile <utsikt>/justfile install vX.Y.Z <dir>"),
    h(
      "p",
      {},
      "The page's HTML has an element to draw in, and loads the script:",
    ),
    code(
      '<!DOCTYPE html>\n<title>Lines</title>\n<main id="app"></main>\n' +
        '<script type="module" src="lines.js"></script>',
    ),
    h(
      "p",
      {},
      "esbuild compiles each file on its own, without a bundle, into one flat " +
        "directory, so that ",
      h("code", {}, "./view.js"),
      " is found next to the page's script:",
    ),
    code(
      "esbuild --format=esm --outdir=public <dir>/src/*.ts\n" +
        "esbuild --format=esm --outdir=public web/*.ts",
    ),
    h(
      "p",
      {},
      h("code", {}, "README.md"),
      " in utsikt's repo has a whole small page and what deno needs, and ",
      h("code", {}, "UPDATING.md"),
      " how to update the copy and what each release changes.",
    ),
  );
}

function module({ name, about, entries }: Module): View<Action> {
  return h(
    "article",
    { key: name },
    h("h3", {}, h("code", {}, name)),
    h("p", {}, about),
    entries.map(({ signature, doc }) =>
      h(
        "pre",
        {},
        h(
          "code",
          {},
          h("strong", {}, signature),
          doc === "" ? null : `\n${doc}`,
        ),
      )
    ),
  );
}

/** Where the page is drawn, its frames, and how an example's element is found. */
export interface Where {
  readonly root: HostElement;
  readonly doc: HostDocument;
  readonly frames: Frames;
  readonly find: (id: string) => HostElement;
}

export function open(where: Where): void {
  const { dispatch } = start({
    init: { state: { failures: {} }, effects: [] },
    update: (state, action: Action) => ({
      state: update(state, action),
      effects: [],
    }),
    view,
  }, {
    mount: (dispatch) =>
      renderer(where.root, where.doc, dispatch, { frames: where.frames }),
    run: () => {},
    schedule: where.frames.draw,
    empty: [],
  });
  // The page's first draw, scheduled before this, makes the examples' elements.
  where.frames.draw(() => {
    for (const example of examples) {
      example.mount({
        root: where.find(`${example.id}-demo`),
        doc: where.doc,
        frames: where.frames,
        failed: (error) =>
          dispatch({
            type: "failed",
            example: example.id,
            error: String(error),
          }),
        drew: () => dispatch({ type: "drew", example: example.id }),
      });
    }
  });
}
