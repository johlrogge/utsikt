// The site's own page: an utsikt app, with each example a small app of its own, drawn
// in an element that the page makes. What an example throws is shown by the page, in a
// line under the example, until the example draws again. Sources and API modules are
// folded, and which are open is the page's state.

import { start } from "./app.js";
import { broken } from "./broken.js";
import { confirm } from "./confirm.js";
import { counter } from "./counter.js";
import { api, type Module, sources } from "./data.js";
import type { Frames } from "./frame.js";
import { mount, type Place } from "./host.js";
import { lines } from "./lines.js";
import { type HostDocument, type HostElement, renderer } from "./reconcile.js";
import { tenThousand } from "./rows.js";
import { type View, viewsOf } from "./view.js";
import { sine } from "./wave.js";

interface State {
  /** What each example last threw, by its id, until it draws again. */
  readonly failures: Readonly<Record<string, string>>;
  /** The ids of the open folds. */
  readonly open: readonly string[];
}

type Action =
  | { type: "failed"; example: string; error: string }
  | { type: "drew"; example: string }
  | { type: "toggled"; id: string; open: boolean };

const h = viewsOf<Action>();

interface Example {
  readonly id: string;
  readonly title: string;
  readonly about: string;
  /** The example's file, whose text is shown. */
  readonly file: string;
  readonly mount: (place: Place) => void;
}

const ex = {
  counter: {
    id: "counter",
    title: "A counter",
    about: "The loop, and nothing else.",
    file: "counter.ts",
    mount: (place) => mount(counter, place),
  },
  lines: {
    id: "lines",
    title: "A list",
    about:
      "Type a line and press Ctrl+Enter, or Cmd+Enter. Then tab to a Remove button " +
      "and press Enter: the line goes, and the focus goes to its neighbour, not to " +
      "the top of the page.",
    file: "lines.ts",
    mount: (place) => mount(lines, place),
  },
  rows: {
    id: "rows",
    title: "Ten thousand rows",
    about:
      "Click a row, then press Up, Down, Home or End: the current row moves, and " +
      "the page stays. Only the rows near the visible part are drawn.",
    file: "rows.ts",
    mount: (place) => mount(tenThousand, place),
  },
  confirm: {
    id: "confirm",
    title: "A dialog and a menu",
    about:
      "Press Update all… and Tab around: the focus stays in the dialog. Esc or " +
      "Cancel closes it, and the focus goes back to the button. Open More, and " +
      "click anywhere outside it to close it.",
    file: "confirm.ts",
    mount: (place) => mount(confirm, place),
  },
  wave: {
    id: "wave",
    title: "A canvas",
    about:
      "Press More or Fewer, or make the window narrower: the wave is painted again.",
    file: "wave.ts",
    mount: (place) => mount(sine, place),
  },
  broken: {
    id: "broken",
    title: "Break the view",
    about: "Press Break, then try the buttons on the screen that stayed.",
    file: "broken.ts",
    mount: (place) => mount(broken, place),
  },
} satisfies Record<string, Example>;

const sections = [
  { id: "what", title: "What it is" },
  { id: "owns", title: "What utsikt owns, what the page owns" },
  { id: "model", title: "The model" },
  { id: "examples", title: "Examples" },
  { id: "start", title: "Getting started" },
  { id: "api", title: "API" },
] as const;

type Id = (typeof sections)[number]["id"];

const at = (id: Id) => sections.find((s) => s.id === id)!;

/** What utsikt does the same on every page, where to try it, and where README tells. */
export const owned: readonly {
  name: string;
  text: string;
  at?: { id: string; title: string };
  readme: string;
}[] = [
  {
    name: "Focus",
    text:
      "stays on a node that a draw keeps, goes to a neighbour when its node is " +
      "removed, and follows the state with focus: { when }.",
    at: ex.lines,
    readme: "Focus from the state",
  },
  {
    name: "Keys and clicks",
    text: "an element owns lose their default only when the handler gives an " +
      "action, so an arrow key moves a row and not the page.",
    at: ex.rows,
    readme: "Keys and clicks an element owns",
  },
  {
    name: "Dialogs and menus",
    text:
      "close on Esc or a click outside, a modal keeps Tab inside, and the focus " +
      "goes back to what opened it.",
    at: ex.confirm,
    readme: "Dialogs and menus",
  },
  {
    name: "Long lists",
    text:
      "draw the rows near the visible part with windowed, and memo skips a row " +
      "whose data is the same.",
    at: ex.rows,
    readme: "Long lists",
  },
  {
    name: "Size and visibility",
    text:
      "come as actions from watch: an element's size, that it came into view, " +
      "and where it is in a page that scrolls.",
    readme: "Size and visibility",
  },
  {
    name: "A canvas",
    text:
      "is painted at its size, and again when the size or the data changes.",
    at: ex.wave,
    readme: "Canvas",
  },
  {
    name: "Frames and stop",
    text:
      "one queue for the page, one draw a frame however many actions came, and " +
      "stop releases all that the renderer holds.",
    at: at("model"),
    readme: "A small page",
  },
  {
    name: "Typed text",
    text:
      "shows the state's value; a keystroke the state refuses is written back, " +
      "and a composition is left alone until it ends.",
    at: ex.lines,
    readme: "Forms",
  },
  {
    name: "Errors",
    text:
      "from update or view go to the host's report, and the last good screen " +
      "stays.",
    at: ex.broken,
    readme: "A small page",
  },
];

/** README's recipes, which the page names and has no demo of. */
export const recipes = ["Drag to reorder", "Column resizer", "Swipe to remove"];

function update(state: State, action: Action): State {
  switch (action.type) {
    case "failed":
      return {
        ...state,
        failures: { ...state.failures, [action.example]: action.error },
      };
    case "drew": {
      const { [action.example]: _, ...others } = state.failures;
      return { ...state, failures: others };
    }
    case "toggled": {
      const others = state.open.filter((id) => id !== action.id);
      return { ...state, open: action.open ? [...others, action.id] : others };
    }
  }
}

const code = (text: string): View<Action> => h("pre", {}, h("code", {}, text));

/** A fold, open while its id is in the state. */
function fold(
  state: State,
  id: string,
  summary: View<Action>,
  ...children: View<Action>[]
): View<Action> {
  return h(
    "details",
    {
      key: id,
      class: "fold",
      open: state.open.includes(id) ? "open" : "closed",
      on: {
        toggle: (e) => ({ type: "toggled", id, open: e.currentTarget.open }),
      },
    },
    h("summary", {}, summary),
    ...children,
  );
}

const source = (state: State, file: string): View<Action> =>
  fold(state, `source ${file}`, h("code", {}, file), code(sources[file] ?? ""));

function section(
  id: Id,
  tone: "ground" | "sky",
  ...children: (View<Action> | readonly View<Action>[])[]
): View<Action> {
  return h(
    "section",
    { id, key: id, class: `band ${tone}` },
    h("div", { class: "wrap" }, h("h2", {}, at(id).title), ...children),
  );
}

function view(state: State): View<Action>[] {
  return [
    h(
      "header",
      { class: "band night" },
      h(
        "div",
        { class: "wrap hero" },
        h(
          "div",
          { class: "pitch" },
          h("h1", {}, h("img", { src: "logo.png", alt: "utsikt" })),
          h(
            "p",
            { class: "lead" },
            "A tiny, typed view layer for web pages. Views are plain data, drawn " +
              "from one state. This page is made with it.",
          ),
          h(
            "p",
            {},
            "utsikt owns what must behave the same on every page: focus, keys, " +
              "overlays, long lists, frames. How a page looks is its own.",
          ),
          h(
            "ul",
            { class: "toc", "aria-label": "Contents" },
            sections.map(({ id, title }) =>
              h("li", { key: id }, h("a", { href: `#${id}` }, title))
            ),
          ),
        ),
        demo(state, ex.counter, "aside"),
      ),
    ),
    what(),
    owns(),
    model(state),
    section(
      "examples",
      "ground",
      h(
        "p",
        {},
        "Each example is its own small app, drawn in its own box. They all run in " +
          "the same host:",
      ),
      source(state, "host.ts"),
      [ex.lines, ex.rows, ex.confirm, ex.wave].map((e) =>
        demo(state, e, "example")
      ),
    ),
    started(),
    section(
      "api",
      "ground",
      h(
        "p",
        {},
        "Every exported name, from the doc comments of utsikt's sources.",
      ),
      api.map((m) => module(state, m)),
    ),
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
    "ground",
    h(
      "ul",
      { class: "values" },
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

function owns(): View<Action> {
  return section(
    "owns",
    "sky",
    h(
      "ul",
      { class: "owned" },
      owned.map(({ name, text, at, readme }) =>
        h(
          "li",
          { key: name },
          h("strong", {}, name),
          ` ${text}`,
          h(
            "span",
            { class: "see" },
            at === undefined
              ? null
              : h("a", { href: `#${at.id}` }, `Try it: ${at.title}`),
            `README: ${readme}`,
          ),
        )
      ),
    ),
    h(
      "p",
      {},
      `Recipes made of these, in README: ${recipes.join(", ")}.`,
    ),
    h(
      "p",
      {},
      "The page owns the rest: how it looks, its words, its data and how it is " +
        "fetched, which keys mean what, and where its links go. utsikt draws no " +
        "look of its own, not even for a dialog.",
    ),
  );
}

function model(state: State): View<Action> {
  const button = viewsOf<{ type: "added" }>()("button", {
    type: "button",
    on: { click: { type: "added" } },
  }, "Add");
  return section(
    "model",
    "ground",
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
      "The app and the renderer share one frame queue, from ",
      h("code", {}, "frames()"),
      ". The actions of the events before a frame are drawn in it, once, and an " +
        "action from a measure, such as a scroll's, is drawn before the browser " +
        "paints. An ",
      h("code", {}, "update"),
      " that returns the state it was given, the same object, draws nothing new: ",
      h("code", {}, "view"),
      " isn't called, and only the fields whose event gave an action are written " +
        "back. ",
      h("code", {}, "stop()"),
      ", from ",
      h("code", {}, "start"),
      ", draws the host's ",
      h("code", {}, "empty"),
      " screen at once and releases all the renderer holds: its observers, its " +
        "listeners, its overlays. Every action after it does nothing.",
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
      ", and the last good state and screen stay:",
    ),
    demo(state, ex.broken, "example"),
  );
}

/** An example on its own, beside its source on a wide screen, or set aside, stacked. */
function demo(
  state: State,
  example: Example,
  kind: "example" | "aside",
): View<Action> {
  const failure = state.failures[example.id];
  return h(
    "article",
    { id: example.id, key: example.id, class: kind },
    h(
      "div",
      { class: "side" },
      h("h3", {}, example.title),
      h("p", {}, example.about),
      h(
        "div",
        { class: "frame", key: "frame" },
        h("span", { class: "live", "aria-hidden": "true" }, "live"),
        h("div", { id: `${example.id}-demo`, class: "demo", key: "demo" }),
      ),
      failure === undefined
        ? null
        : h("p", { role: "alert", key: "failure" }, `report got ${failure}`),
    ),
    source(state, example.file),
  );
}

function started(): View<Action> {
  return section(
    "start",
    "sky",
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
    code(sources["small-page.html"] ?? ""),
    h(
      "p",
      {},
      "The script is a whole small page, the one in README: a state, an ",
      h("code", {}, "update"),
      ", a view, and the host that ",
      h("code", {}, "start"),
      " runs, with the page's frames, and the ",
      h("code", {}, "empty"),
      " screen that ",
      h("code", {}, "stop"),
      " draws:",
    ),
    code(sources["small-page.ts"] ?? ""),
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
      " in utsikt's repo has what deno needs and a section on each thing utsikt " +
        "owns, and ",
      h("code", {}, "UPDATING.md"),
      " how to update the copy and what each release changes.",
    ),
  );
}

function module(state: State, { name, about, entries }: Module): View<Action> {
  return fold(
    state,
    `api ${name}`,
    h("code", {}, name),
    h("p", {}, about),
    ...entries.map(({ signature, doc }) =>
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

const first: State = { failures: {}, open: [] };

export function open(where: Where): void {
  const { dispatch } = start({
    init: { state: first, effects: [] },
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
    for (const example of Object.values(ex)) {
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
