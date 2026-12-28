# utsikt

![utsikt: a mountain and a sun in a closed frame, over three bands of water](site/logo.png)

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
import { frames } from "./frame.js";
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
const queue = frames(); // One queue for the page's frames.

const { dispatch, stop } = start({ init, update, view: page }, {
  mount: (dispatch) => renderer(root, document, dispatch, { frames: queue }),
  run: () => {}, // This page has no effects.
  schedule: queue.draw,
  empty: [], // What `stop` draws.
});
```

`update` and `page` are pure functions, so they can be tested without a browser. Work such as fetching goes in `effects`, as data, and `run` performs it. An `update` that returns the state it was given, the same object, draws the last screen again without calling `page`, and the renderer, given the views it drew last, only writes back the elements whose event gave an action; its effects still run.

The renderer and the app share one frame queue. `queue.next` runs a callback in the next frame, once per frame however many; the renderer measures and autoscrolls in it. `queue.draw`, from a callback of the frame that runs, runs one at that frame's end, after its callbacks; from outside a frame, or from a draw, it runs in the next frame, in its turn in the queue. So an action from a measure, such as a scroll's `watch.viewport`, is drawn before the browser paints, and an action from an event waits for the next frame, one draw for all. What `next` queues in a frame goes to the following one, so neither a draw that asks for a measure nor one whose draw dispatches again loops in a frame. A callback that throws stops none of the others; the frame throws it after them. `schedule: (draw) => requestAnimationFrame(draw)` still works, a frame later, and a renderer without `frames` has its own queue. Its `changed()` tells the listeners that `onChanged(listener)` adds, until the function it returns is called; each renderer calls it after a draw that wrote, so a [viewport watcher](#a-long-list-in-a-page-that-scrolls) in any root on the queue is measured. `frames(request)` runs its frames with `request`, `requestAnimationFrame` by default; in a test, `frames(doc.frame.bind(doc))` puts them on `doc.tick()` of `tests/dom.ts`.

If `update` or `page` throws, the page keeps its last good state and screen, and tries again on the next action. The error goes to the host's `report`, if it has one, or else to `console.error`.

`start` gives the `dispatch` that sends the page an action from outside, and `stop`. `stop()` draws the host's `empty` screen at once, not in a frame, so it works on a hidden page that gets none. A renderer drawn empty releases all it holds: its observers, its autoscroll loop, its document and window listeners, its overlays and the inert it set, and the focus inside the root goes to the body. After it, every action, an effect's dispatch included, and a draw already scheduled, does nothing; a second `stop` too. Effects later in the step whose effect called `stop` still run, but their dispatches do nothing. A page with several roots stops each one before it drops its element.

## Dialogs and menus

The page's state says what is open, and the view marks the element with `overlay`, on a `div`, a `section` or an `li`, with the action that closes it:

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

Both moves of the focus, into the overlay and back to its opener, use `preventScroll`, so the page stays where it is drawn. Tab between the elements of a modal moves the focus as the browser's own Tab does, scroll and all.

A `gesture`, such as `{ kind: "gesture", close: { type: "dragCancelled" } }` on the row being dragged while the drag lasts, only gives its `close` on Esc when it is the top overlay: it keeps its node, so a captured pointer stays captured, moves no focus, keeps no Tab inside and doesn't close on a click outside.

A click on the button that opens a menu comes before the click outside, so closing must be safe to do twice. utsikt hears Esc last, at the document, and doesn't stop it: a listener of the page that must not act on it ignores Esc while its state has an overlay open. The renderer listens on the document only while an overlay is open, so a page that you drop leaves nothing behind; draw it empty first if an overlay may be open. How an overlay looks, and its backdrop, belong to the page's CSS; utsikt draws none.

A modal ignores the page behind it inside the root only. When the root is not the whole page, name the elements outside it that a modal shuts off, by id:

```ts
renderer(root, document, dispatch, { outside: ["nav", "status"] });
```

While a `modal` is open, even under a menu or a gesture, the renderer makes them `inert`, for clicks, links, the focus and screen readers. When the last modal closes it clears `inert` on them, even on one that the page had made inert itself. A menu or a gesture alone makes nothing inert. The renderer looks the ids up when a modal opens, and clears the same nodes when it closes, so a named element must stay the same node while a modal is open. An id with no element in the document then throws, naming it, after the draw has given the modal the focus; the next draw with a modal open tries again, though not one given the very views of the last draw, which writes back only what the user changed. The renderer is the one owner of `inert` on those elements: no other code sets it on them, and two renderers must not name the same id.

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

A field shows the `value` of the state. Each draw writes the attributes it last drew back to every element whose event gave an action since, in a row that `memo` skipped too, so an update that returns the state it was given refuses the keystroke, a `change` or a `details` toggle. An event whose handler gives `null` is ignored, and its field is left as the user has it, as during a composition, until a draw writes the field; so is a field drawn without a `value`.

An attribute that is on or off takes two words, never `true` and `false`: its own name for on, and a word for off. `disabled` is `"disabled"` or `"enabled"`, `readonly` is `"readonly"` or `"editable"`, `required` is `"required"` or `"optional"`, `multiple` is `"multiple"` or `"single"`, `selected` on an `option` is `"selected"` or `"unselected"`, and `open` on `details` is `"open"` or `"closed"`.

`aria-current` on a link or a button, as the open playlist in a rail, is `"page"`, `"location"` or `"true"`, never `"false"`: left out, it is absent, which is what `false` means in ARIA.

A field or a button that the view marks with `focus: "on-create"` takes the focus when a draw creates it, and with `"select-on-create"` its text is selected too, as for a "Restore as…" field that opens with the old name in it. It takes the focus without the browser's scroll, with `preventScroll`, and is then scrolled into view to the nearest edge, so a field already in view stays where it is. A draw that keeps it leaves the focus alone, and if one draw creates several, the last one has it. One behind an open modal doesn't take the focus. Text fields give `blur` when the focus leaves them, which may be during a draw that moves the focus; a field that a draw removes gives none in `tests/dom.ts`, while a browser may give one in the middle of the draw, so a host should draw after `dispatch` returns, as `start()` does, not inside it. Each draw moves the focus at most once: to the last element in document order that asks for it, with `on-create` or with a new token (see [Focus from the state](#focus-from-state)), never one behind an open modal; else to a new overlay's first one; else back after a removal, to the nearest element that can have it, with `preventScroll`, so that a windowed list that drops the focused row doesn't scroll the page away. An element that can't have the focus, such as a `div` without `tabindex`, is skipped, and the next rule applies.

A text field's `type` is `"text"`, the default, `"password"` or `"search"`, with the same `value` and `input`. The browser's clear button in a search field gives `input` with an empty value. `inputmode` is `"decimal"` or `"numeric"`, for the keyboard a phone shows, and `maxlength` is a number, as for a BPM field.

A `select` takes `name`, `disabled` and a `change` event, whose `currentTarget.value` is the chosen option's `value`. Its choice is the state's, as a field's text is: after a draw patches its options, the renderer sets its `value` to the option marked `selected`, or with none marked to the first, as a browser does. A choice the update refuses is set back by the next draw, through the same path as a refused keystroke:

```ts
h(
  "select",
  { name: "profile", on: { change: (e) => ({ type: "picked", profile: e.currentTarget.value }) } },
  profiles.map((p) =>
    h("option", { key: p, value: p, selected: p === s.profile ? "selected" : "unselected" }, p)
  ),
);
```

A file field has no `value`, since browsers throw on writing one. To clear its choice after a save, change its `key`, here a count of uploads in the state: the field is made anew.

## Swipe to remove

`div`, `li`, `ul`, `ol`, `span` and `button` give `pointerdown`, `pointermove`, `pointerup`, `pointercancel` and `lostpointercapture`. A handler reads the event's `clientX`, `clientY`, `pointerType` and `pointerId`, and its own `currentTarget`'s `getBoundingClientRect()`, never another node. With `capture: "pointer"`, the first `pointerdown` or `pointermove` whose handler gives an action captures the pointer on the element, before the action, so its moves come there even outside it, and even if the action takes the element away. A pointer the element holds already is left as it is, and so is one that presses nothing, such as a hovering mouse. An element that loses the pointer to another gets `lostpointercapture`, which bubbles. One that gives `null` leaves the pointer as the browser has it: a touch stays captured by the element it began on, such as a button inside the row, and a mouse by none.

A gesture is state. The swipe holds `{ pointerId, startX, startY, dx, by }`, where `by` is what has the touch: `null` at first, then `{ row }` when a row takes it as a swipe, or `"scroll"` for good, and `swiped` is true from a swipe's end to the next `pointerdown`. The list hears the press, the end and the moves, and captures nothing; a row takes the swipe, and the finger, once it moves 10px to the left, more than down. So a swipe starts anywhere in the row, on its button too, and a tap stays the button's click:

```ts
// The row that has the touch, if one has.
const rowOf = ({ swipe }: S): string | null =>
  swipe?.by && swipe.by !== "scroll" ? swipe.by.row : null;

const list = (s: S): View<Action> =>
  h("ul", {
    class: "tracks",
    on: {
      // The list hears the press, the end and a scroll: it captures nothing.
      pointerdown: ({ pointerType, pointerId, clientX: x, clientY: y }) =>
        pointerType === "touch"
          ? { type: "touched", pointerId, x, y }
          : s.swiped
          ? { type: "pressed" }
          : null,
      // Past 10px more down than across, while nothing has it, the touch is a scroll.
      pointermove: ({ pointerId, clientX: x, clientY: y }) =>
        s.swipe?.pointerId === pointerId && s.swipe.by === null &&
          Math.abs(y - s.swipe.startY) >
            Math.max(10, Math.abs(x - s.swipe.startX))
          ? { type: "scrolled", pointerId }
          : null,
      pointerup: (e) =>
        e.pointerType === "touch"
          ? {
            type: "swipeEnded",
            pointerId: e.pointerId,
            width: e.currentTarget.getBoundingClientRect().width,
          }
          : null,
      pointercancel: ({ pointerId }) => ({ type: "swipeDropped", pointerId }),
    },
  }, s.tracks.map((t) => track(s, t)));

const track = (s: S, t: Track): View<Action> =>
  h(
    "li",
    {
      key: t.id,
      class: "track",
      capture: "pointer",
      style: { "--swipe-dx": `${rowOf(s) === t.id ? s.swipe?.dx : 0}px` },
      on: {
        // Past 10px more to the left than down, while nothing has it, the row takes
        // the touch, and captures the finger.
        pointermove: ({ pointerId, clientX: x, clientY: y }) =>
          s.swipe?.pointerId === pointerId && (rowOf(s) === t.id ||
              s.swipe.by === null &&
                s.swipe.startX - x > Math.max(10, Math.abs(y - s.swipe.startY)))
            ? { type: "swipeMoved", id: t.id, pointerId, x }
            : null,
      },
    },
    h(
      "button",
      { type: "button", on: { click: { type: "opened", id: t.id } } },
      t.title,
    ),
  );
```

```ts
function update(s: S, a: Action): S {
  if (a.type === "opened") return s.swiped ? s : { ...s, open: a.id };
  if (a.type === "pressed") return { ...s, swiped: false };
  // A row that goes takes its swipe: the browser tells the document, not the row, that
  // the capture went with it.
  if (a.type === "removed") {
    const tracks = s.tracks.filter((t) => t.id !== a.id);
    return { ...s, tracks, swipe: rowOf(s) === a.id ? null : s.swipe };
  }
  if (a.type === "touched") {
    const { pointerId, x: startX, y: startY } = a;
    const swipe = { pointerId, startX, startY, dx: 0, by: null };
    return s.swipe ? s : { ...s, swiped: false, swipe };
  }
  // Only the finger that began the swipe moves it, and only what has it, or nothing yet.
  const { swipe } = s;
  if (swipe?.pointerId !== a.pointerId) return s;
  const row = rowOf(s);
  switch (a.type) {
    case "swipeMoved": {
      if (swipe.by !== null && row !== a.id) return s;
      const dx = Math.min(0, a.x - swipe.startX);
      return { ...s, swipe: { ...swipe, by: { row: a.id }, dx } };
    }
    case "scrolled":
      return swipe.by ? s : { ...s, swipe: { ...swipe, by: "scroll" } };
    case "swipeEnded": {
      const gone = -swipe.dx > a.width / 3;
      const tracks = s.tracks.filter((t) => !gone || t.id !== row);
      return { ...s, tracks, swipe: null, swiped: row !== null };
    }
    case "swipeDropped":
      return { ...s, swipe: null };
  }
}
```

```css
.track { touch-action: pan-y; translate: var(--swipe-dx) 0; }
```

Only a touch swipes. A mouse gives nothing, so it neither captures nor draws, except a press after a swipe, which ends `swiped` so that its click opens. A second finger is ignored until the first is up. A move carries where the finger is, not how far it went, so a move that comes before the draw loses nothing, and one that comes before the draw of the press gives `null` and captures nothing, until the next one. Past a third of the list's width, the end removes the row; short of it, the row snaps back. When the row takes the finger, the button's `lostpointercapture` bubbles to the row and the list, which don't listen for it, so the swipe goes on. A row removed during its swipe, by a `removed` from elsewhere, takes the swipe with it, or no later touch could start one. `touch-action: pan-y` leaves a vertical move to the browser, which scrolls and gives `pointercancel`, and that drops the swipe. When the list can't scroll, the browser cancels nothing, so the list marks the touch as a scroll itself: a move past 10px from the press, more down than across, while nothing has the touch, makes `by` `"scroll"`, and no row takes the touch after that, however far it goes to the side. The row's own test, more to the left than down, keeps a first move down and to the left from being taken before the list sees it. The update decides who has the touch, since the views only know the last draw: two moves before a draw can give a `scrolled` and then a `swipeMoved`, or the other way round, and the update takes the first and ignores the second. A late `swipeMoved` still captures the finger on the row, which changes nothing: the row draws no swipe, and the end still bubbles to the list. The views' tests only save actions, so a scroll gives `scrolled` once. The scroll ends with the touch, as a swipe does. The browser may still give a click after a swipe, and the state ignores it until the next `pointerdown`; a tap that drifts by 10px or less captures nothing, so its click opens.

## Keys and clicks an element owns

An element owns its keys and clicks as it owns its pointer. `owns` lists the events it owns, of the ones its tag gives: `"keydown"` on a `div`, `li`, `input` or `textarea`, `"click"` on a `div`, `li`, `button` or `canvas`, and `"wheel"` on a `div` or `canvas`. An owned event whose handler gives an action stops its default, before the action; one that gives `null` keeps it. Without `owns`, or with `owns: []`, every event keeps its default.

With `owns: ["keydown"]`, a track row with `tabindex: "0"` plays on Space and Enter, and the page does not scroll. Alt+Up on the first row gives `null` and moves nothing, and the browser does what it does.

With `owns: ["click"]`, a card that is a link, with a play button inside it, plays without following the link. Only the default is stopped: the click still bubbles, and an enclosing element's click action still comes after the button's.

```ts
h("a", { href: `/albums/${album.id}`, class: "card" }, [
  h("button", {
    type: "button",
    owns: ["click"],
    on: { click: { type: "played", album: album.id } },
  }, "Play"),
  album.title,
]);
```

A `div` or a `canvas` also gives `wheel`, a `WheelEvent` with `deltaX`, `deltaY`, `deltaMode`, `ctrlKey` and `clientX`, and with `owns: ["wheel"]` a wheel or a trackpad that gives an action doesn't scroll the page, as for a strip that zooms. A browser lets a listener stop a wheel's default only if it was added as not passive, and a passive one lets the page scroll at once. So the renderer adds the `wheel` listener passive unless the element owns `"wheel"`, and adds it again when a later draw changes that. The other events' listeners are not passive, owned or not.

## Focus from the state

With `focus: { when: token }` on an `input`, `textarea`, `button`, `div` or `li`, a draw that keeps the element and finds the token changed since the draw before gives it the focus, and scrolls it into view to the nearest edge, as `on-create` does. A draw that creates it gives it the focus too when the token was never drawn before, on any element. So a step to a row that isn't drawn yet, such as the first row of the next page, focuses it in the draw that creates it, while a list drawn anew with old tokens, as when a filter or a tab hid it for a while, never takes the focus back. The renderer keeps every token it has drawn for that: one small entry per step of the focus with a count, freed when the page reloads. On the first draw a created element doesn't ask; `on-create` is for that. The same token on later draws asks for nothing either, so a click elsewhere stays where it went. The token is compared per element, with the one that element had in the draw before: a row that newly gets the token asks, whatever its value, so a page that moves `current` without counting up still moves the focus, and the count is only needed to ask again for the row that has it. The token is a string or a number from the state. Make it a count in the state that every ask counts up, one for the whole page: a new count is then new to every element, kept or created. A token that names something, such as a row's key, may have been drawn before, and then a created row with it doesn't ask.

A list's keys, Up and Down, `j` and `k`, Home and End, move the focus between rows that way. The rows have a roving tabindex, `"0"` on the current one and `"-1"` on the others, and own their keys, so the page doesn't scroll as well. The `keydown` names the row it came from, so a step is from the row that had the focus, and `update` counts the steps:

```ts
type Action = { type: "step"; from: string; by: number | "first" | "last" };
type State = {
  rows: readonly { key: string; title: string }[];
  current: string;
  asked: number;
};

const by = (e: KeyboardEvent): Action["by"] | null =>
  e.key === "ArrowDown" || e.key === "j"
    ? 1
    : e.key === "ArrowUp" || e.key === "k"
    ? -1
    : e.key === "Home"
    ? "first"
    : e.key === "End"
    ? "last"
    : null;

const list = (s: State) =>
  h("ul", {}, s.rows.map((row) =>
    h("li", {
      key: row.key,
      tabindex: row.key === s.current ? "0" : "-1",
      owns: ["keydown"],
      on: {
        keydown: (e) => {
          const step = by(e);
          return step === null ? null : { type: "step", from: row.key, by: step };
        },
      },
      ...(row.key === s.current ? { focus: { when: s.asked } } : {}),
    }, row.title)
  ));

function update(s: State, a: Action): State {
  const at = s.rows.findIndex((row) => row.key === a.from);
  const last = s.rows.length - 1;
  const to = a.by === "first" ? 0
    : a.by === "last" ? last
    : Math.max(0, Math.min(last, at + a.by));
  return { ...s, current: s.rows[to]!.key, asked: s.asked + 1 };
}
```

A step past the end still counts, so the row is scrolled into view again. The state names the row, and the view gives the token to it alone, so nothing names a row that is gone. `tests/focus_test.ts` runs this list.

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

## Canvas

A `canvas` is an element the page draws itself, such as a waveform. Its `paint` is `paint(draw, data)`, and `draw(g, data, size, last)` draws in CSS pixels on a cleared canvas:

```ts
const strip = (g: CanvasRenderingContext2D, peaks: Float32Array, { width, height }: Size) => {
  const step = peaks.length / width;
  for (let x = 0; x < width; x++) {
    const p = peaks[Math.floor(x * step)]!;
    g.fillRect(x, (height - p * height) / 2, 1, p * height);
  }
};
h("canvas", { role: "img", "aria-label": "Waveform", paint: paint(strip, deck.peaks) });
```

The renderer paints when the canvas gets its first size, from the same ResizeObserver as [`watch.resized`](#size-and-visibility), whenever its size changes, and in a draw whose `draw` or `data` is not the same reference, `===`, as in the last paint, the same rule as [`memo`](#big-lists-keep-rows-stable). So `draw` is hoisted, and the data kept stable between draws. Nothing is painted before the first size, and a canvas inside a skipped `memo` is not painted. A hidden canvas, as under `display: none`, has the size 0 by 0, and is painted at it. Painting is synchronous, in the draw or in the observer's callback, not a frame later, and it is no write: a draw that only paints measures no [`watch.viewport`](#a-long-list-in-a-page-that-scrolls). The renderer owns `width` and `height`: at every paint it sets them to the CSS size times the viewport's `devicePixelRatio`, rounded, which resets the context and clears the canvas, and then scales the context by the ratio. So the page can't blank the canvas by accident, and each `draw` starts from a fresh context. CSS must give the canvas both a width and a height, as `width: 100%; height: 6rem`: without one, the canvas takes its size from its backing size, which grows at each paint on a screen with a ratio above 1.

`last` is what `draw` returned the last time for this node, such as a cache of the peaks at this width, and `undefined` the first time and for a new node, as for a new key. The canvas is still cleared before every paint, so memory holds caches, not pixels. A `draw` that throws is tried again, with the memory it had, at the next draw that reaches the canvas: not one inside a skipped `memo`, nor one of the same views as the last. In the observer's callback, a canvas that throws keeps the others in the batch from nothing, and the first error is thrown after them. A canvas without a 2d context throws at every draw that reaches it, and at every new size. Pointer input comes through `on` and `capture`, as on any element. A playhead that moves every frame is not a repaint: put an element over the canvas and move it with a [custom property](#values-for-the-css).

In `tests/dom.ts`, `doc.resize(el, size)` paints, `el.width` and `el.height` are the backing size, `el.drawn` records each set of them and each call and property set on the 2d context as `[name, ...args]`, `el.hasContext = false` takes the context away, and `doc.viewport.devicePixelRatio` is 1 unless a test sets it.

## Autoscroll

`autoscroll` on the scrolling element, such as a list, scrolls it while the pointer is near its top or bottom, as a drag needs. The view gives it only while the drag lasts:

```ts
h("ul", {
  class: "tracks",
  autoscroll: s.drag ? { edge: 40, scrolled: (by) => ({ type: "scrolled", by }) } : undefined,
}, rows);
```

Each frame, with the pointer within `edge` px of the element's top or bottom, it scrolls by up to 20px, linearly more the nearer the edge, and 20px at it or beyond it, only as far as the browser lets it. Only `clientY` counts: a pointer above the list scrolls it whatever its `clientX`, as a browser's own autoscroll does. `scrolled` gets the distance, negative when up, and never 0, so a drop index that depends on the scroll follows while the pointer stands still. The pointer's position comes from the document's `pointermove`, in the capture phase, so a captured pointer counts; there is none until the first move. While an element has the field, the renderer runs one frame loop and that listener; with none, the loop ends at its next frame and the listener goes, so a page drawn empty leaves neither. A `HostDocument` may give its own `frame`, as `tests/dom.ts` does: there `doc.tick()` runs the frames queued so far, `doc.frames` holds them, and a test sets `rect`, `scrollHeight` and `clientHeight`, and `scrollTop` stays between 0 and their difference.

With `scrolls: "page"`, for a list in [a page that scrolls](#a-long-list-in-a-page-that-scrolls), the edges are the window's top and bottom, 0 and `innerHeight`, and the page scrolls, with `scrollTo`, from the window's `scrollY`; `scrolled` gets what the page took, the same way, and a `watch.viewport` on the list is measured in the same frame, so the step and the rows it brings are drawn before the browser paints. The default, `"self"`, scrolls the element. `"page"` is for one dragged list at a time: two lists with it each scroll the window in a frame. In `tests/dom.ts`, `doc.viewport.scrollTo` stays between 0 and `pageHeight` less `innerHeight`.

## Drag to reorder

A drag is state too, and needs nothing more than the parts above: [the pointer](#swipe-to-remove) for the handle, [`watch`](#size-and-visibility) for the rows' heights, [`autoscroll`](#autoscroll) for the list, and a [`gesture`](#dialogs-and-menus) for Esc. The handle's `pointerdown` captures the pointer and records which row is dragged and from where; the dragged row's handle hears the moves. Every handle hears the end, since a quick release may come before the drag is drawn, and `update` ignores a pointer that isn't the drag's. Each row tells its height, so rows of different heights, such as a title that wraps, work:

```ts
type Action =
  | { type: "rowResized"; id: string; height: number }
  | { type: "removed"; id: string }
  | { type: "pressed" }
  | { type: "opened"; id: string }
  | { type: "dragBegan"; id: string; pointerId: number; y: number }
  | { type: "dragMoved"; pointerId: number; y: number }
  | { type: "dragEnded"; pointerId: number; y: number }
  | { type: "dragDropped"; pointerId: number }
  | { type: "dragCancelled" }
  | { type: "dragScrolled"; by: number };
type Row = { id: string; title: string };
interface Drag {
  id: string;
  pointerId: number;
  startY: number;
  y: number;
  scroll: number;
}
interface S {
  rows: Row[];
  heights: Record<string, number>;
  drag: Drag | null;
  dragged: boolean;
  open: string | null;
}

const list = (s: S): View<Action> => {
  const to = s.drag ? dropIndex(s, s.drag) : -1;
  return h("ul", {
    class: "rows",
    autoscroll: s.drag
      ? { edge: 40, scrolled: (by) => ({ type: "dragScrolled", by }) }
      : undefined,
  }, s.rows.map((r, i) => row(s, r, i === to)));
};

function row(s: S, r: Row, drop: boolean): View<Action> {
  const dragged = r.id === s.drag?.id;
  return h(
    "li",
    {
      key: r.id,
      class: ["row", dragged && "dragged", drop && "drop"].filter(Boolean).join(
        " ",
      ),
      overlay: dragged
        ? { kind: "gesture", close: { type: "dragCancelled" } }
        : undefined,
      watch: {
        resized: ({ height }) => ({ type: "rowResized", id: r.id, height }),
      },
      on: {
        pointerdown: () => s.dragged ? { type: "pressed" } : null,
        click: { type: "opened", id: r.id },
      },
    },
    h("span", {
      class: "handle",
      "aria-hidden": "true",
      capture: "pointer",
      on: {
        pointerdown: ({ button, pointerId, clientY: y }) =>
          s.drag || button !== 0
            ? null
            : { type: "dragBegan", id: r.id, pointerId, y },
        // Every handle hears the end, which may come before the drag is drawn.
        pointerup: ({ pointerId, clientY: y }) => ({
          type: "dragEnded",
          pointerId,
          y,
        }),
        pointercancel: ({ pointerId }) => ({ type: "dragDropped", pointerId }),
        lostpointercapture: ({ pointerId }) => ({
          type: "dragDropped",
          pointerId,
        }),
        // Only the dragged row's handle hears the moves, as it captured the pointer.
        ...dragged
          ? {
            pointermove: ({ pointerId, clientY: y }) => ({
              type: "dragMoved",
              pointerId,
              y,
            }),
          }
          : {},
      },
    }, "⠿"),
    r.title,
  );
}

/** Where the dragged row lands: after each other row whose middle its own passed. */
function dropIndex(s: S, drag: Drag): number {
  const from = s.rows.findIndex((r) => r.id === drag.id);
  const heights = s.rows.map((r) => s.heights[r.id] ?? 0);
  const mids = heights.map((height, i) =>
    heights.slice(0, i).reduce((a, b) => a + b, 0) + height / 2
  );
  const mid = mids[from]! + drag.y - drag.startY + drag.scroll;
  return mids.filter((m, i) => i !== from && m < mid).length;
}

/** The rows changed: heights only for those left, and a drag whose row went ends. */
function withRows(s: S, rows: Row[]): S {
  const left = (id: string) => rows.some((r) => r.id === id);
  const heights = Object.fromEntries(
    Object.entries(s.heights).filter(([id]) => left(id)),
  );
  const next = { ...s, rows, heights };
  return s.drag && !left(s.drag.id) ? ended(next) : next;
}

// The browser may still give a click, and the state ignores it until the next press.
const ended = (s: S): S => ({ ...s, drag: null, dragged: true });

function update(s: S, a: Action): S {
  switch (a.type) {
    case "rowResized":
      return { ...s, heights: { ...s.heights, [a.id]: a.height } };
    case "removed":
      return withRows(s, s.rows.filter((r) => r.id !== a.id));
    case "pressed":
      return { ...s, dragged: false };
    case "opened":
      return s.dragged ? s : { ...s, open: a.id };
    case "dragBegan": {
      const { id, pointerId, y } = a;
      const drag = { id, pointerId, startY: y, y, scroll: 0 };
      return s.drag ? s : { ...s, drag, dragged: false };
    }
    case "dragScrolled": {
      const { drag } = s;
      return drag ? { ...s, drag: { ...drag, scroll: drag.scroll + a.by } } : s;
    }
    case "dragCancelled":
      return ended(s);
  }
  // Only the pointer that began the drag moves, drops or ends it.
  const { drag } = s;
  if (drag?.pointerId !== a.pointerId) return s;
  switch (a.type) {
    case "dragMoved":
      return { ...s, drag: { ...drag, y: a.y } };
    case "dragEnded": {
      const rows = s.rows.filter((r) => r.id !== drag.id);
      const moved = s.rows.filter((r) => r.id === drag.id);
      rows.splice(dropIndex(s, { ...drag, y: a.y }), 0, ...moved);
      return ended(withRows(s, rows));
    }
    case "dragDropped":
      return ended(s);
  }
}
```

```css
.handle { display: inline-block; touch-action: none; user-select: none; cursor: grab; }
.drop { box-shadow: 0 -2px 0 var(--line); }
.dragged ~ .drop { box-shadow: 0 2px 0 var(--line); }
.dragged.drop { box-shadow: none; }
```

The drop index is worked out, never stored: the dragged row's middle moves by how far the pointer went plus how far the list scrolled during the drag, and the row lands after every other row whose middle it passed. So the drop line follows the pointer, and the scroll while the pointer stands still. The row at the drop index has `drop`: a line above it when the dragged row comes from below, below it when from above, and none on the dragged row itself.

- Rows move only on `pointerup`, since moving a node releases its pointer's capture.
- Esc, through the `gesture` on the dragged row, `pointercancel` and a lost capture end the drag without a reorder. So does a change of rows that takes the dragged one away; the heights of rows that are gone go too.
- Only a press of the main button drags, and a second pointer is ignored: the handles give `null` while a drag lasts, so it captures nothing, and `update` ignores any pointer but the first.
- The browser may give a click after a drag; as after a swipe, `dragged` ignores it until the next press.
- `touch-action: none` keeps a touch on the handle from scrolling the page. It doesn't apply to an inline element, so the handle is an `inline-block`.
- `resized` tells the content box, so a row's padding, border and margin belong on an element inside it, and the list has no `gap`, or the heights fall short.

## Column resizer

A column's width is state too, and a resizer needs nothing more than [the pointer](#swipe-to-remove) and [keys an element owns](#keys-and-clicks-an-element-owns). It is a `div` with `role: "separator"`, in the Tab order with `tabindex: "0"`, that tells its width with `aria-valuenow` between `aria-valuemin` and `aria-valuemax`, as numbers. Its `pointerdown` captures the pointer and records where the press began and the width then; its moves change the width by how far the pointer went. Its keys step the width, and the width is written as a custom property on the list, for the CSS to lay out the columns:

```ts
type Action =
  | { type: "resizeBegan"; pointerId: number; x: number }
  | { type: "resizeMoved"; pointerId: number; x: number }
  | { type: "resizeEnded"; pointerId: number }
  | { type: "stepped"; by: number }
  | { type: "resized"; width: number };
interface Resize {
  pointerId: number;
  startX: number;
  startWidth: number;
}
interface S {
  width: number;
  resize: Resize | null;
  tracks: { id: string; title: string; artist: string }[];
}

const min = 80;
const max = 400;
const step = 10;
const clamp = (width: number) => Math.min(max, Math.max(min, width));

/** What each key does to the width; other keys keep their default. */
const keyed: Record<string, Action> = {
  ArrowLeft: { type: "stepped", by: -step },
  ArrowRight: { type: "stepped", by: step },
  Home: { type: "resized", width: min },
  End: { type: "resized", width: max },
};

const tracks = (s: S): View<Action> =>
  h(
    "div",
    { class: "tracks", style: { "--col-title": `${s.width}px` } },
    h(
      "div",
      { class: "head" },
      h("span", { id: "title-head" }, "Title"),
      resizer(s),
      h("span", {}, "Artist"),
    ),
    h(
      "ul",
      {},
      s.tracks.map((t) =>
        h(
          "li",
          { key: t.id },
          h("span", {}, t.title),
          h("span", {}, t.artist),
        )
      ),
    ),
  );

function resizer(s: S): View<Action> {
  const ended = ({ pointerId }: PointerEvent): Action => ({
    type: "resizeEnded",
    pointerId,
  });
  return h("div", {
    class: "resizer",
    role: "separator",
    "aria-orientation": "vertical",
    "aria-labelledby": "title-head",
    "aria-valuenow": s.width,
    "aria-valuemin": min,
    "aria-valuemax": max,
    tabindex: "0",
    capture: "pointer",
    owns: ["keydown"],
    on: {
      pointerdown: ({ button, pointerId, clientX: x }) =>
        s.resize || button !== 0 ? null : { type: "resizeBegan", pointerId, x },
      // Only the resize's pointer moves it: a hover, or another pointer, gives nothing
      // and so captures nothing.
      pointermove: ({ pointerId, clientX: x }) =>
        s.resize?.pointerId === pointerId
          ? { type: "resizeMoved", pointerId, x }
          : null,
      pointerup: ended,
      pointercancel: ended,
      lostpointercapture: ended,
      keydown: ({ key }) => keyed[key] ?? null,
    },
  });
}

/** Every width, from the pointer and the keys alike, is clamped here. */
const sized = (s: S, width: number): S => ({ ...s, width: clamp(width) });

function update(s: S, a: Action): S {
  switch (a.type) {
    case "resized":
      return sized(s, a.width);
    case "stepped":
      return sized(s, s.width + a.by);
    case "resizeBegan": {
      const resize = {
        pointerId: a.pointerId,
        startX: a.x,
        startWidth: s.width,
      };
      return s.resize ? s : { ...s, resize };
    }
  }
  // Only the pointer that began the resize moves or ends it.
  const { resize } = s;
  if (resize?.pointerId !== a.pointerId) return s;
  switch (a.type) {
    case "resizeMoved":
      return sized(s, resize.startWidth + a.x - resize.startX);
    case "resizeEnded":
      return { ...s, resize: null };
  }
}
```

```css
.head, .tracks li { display: grid; grid-template-columns: var(--col-title) 1fr; }
.head { position: relative; }
.resizer {
  position: absolute; top: 0; bottom: 0; left: calc(var(--col-title) - 12px); width: 24px;
  background: linear-gradient(var(--line), var(--line)) center / 2px 100% no-repeat;
  cursor: col-resize; touch-action: none;
}
.resizer:focus-visible { outline: 2px solid var(--line); }
```

- `aria-valuenow` follows the width because both come from the same state: a move or a key changes `width`, and the next draw writes it to `--col-title` and to `aria-valuenow` together. A screen reader tells the new value as the keys change it.
- The update clamps every width, in `sized`, from the pointer and from the keys alike, so the column never goes past `min` or `max`, and `aria-valuenow` stays between the two.
- The keys give data, not widths: Left and Right a step, `stepped`, that the update adds to the width in the state, and Home and End `min` and `max`. So a held key, whose presses may come before the next draw, loses no step. Every other key gives `null`, so Tab and the rest keep their default. With `owns: ["keydown"]`, the keys that act stop their default, such as Home scrolling the page. A separator with `"aria-orientation": "horizontal"`, between rows, takes Up and Down instead.
- Only a press of the main button resizes, and a second pointer is ignored. `pointerup`, `pointercancel` and a lost capture end the resize where it is.
- A move by any pointer but the resize's gives `null`, so a hovering mouse draws nothing, and a second finger that slides over the resizer isn't captured.
- `touch-action: none` keeps a touch on the resizer from scrolling the page. The resizer is out of the grid, a 24px wide target for a finger centred on the column's edge, with a 2px line drawn in its middle, so the head's columns line up with the rows'.

## Big lists: keep rows stable

Each draw calls every view function and compares every attribute with its node. For a list of thousands of rows, `memo(tag, key, template, data)` skips a row whose `template` and `data` are the same references, `===`, as in the draw before: the template isn't called, and nothing under the row is read or written. Otherwise it calls `template(data)` and patches as usual. The row is matched by its tag and key, as a plain element with that key, and the template must return an element of that tag, or it is a type error. The match leaves out an overlay on the template's root: a plain `div` that opens as a menu or a modal is a new node, but a memo's root keeps its node. So put a menu or a modal on an element inside the row, not on its root:

```ts
const row = (t: Track) =>
  h("li", { class: t.liked ? "liked" : "" }, h("span", {}, t.title));

const list = (s: State) => h("ul", {}, s.tracks.map((t) => memo("li", t.id, row, t)));
```

The comparison is by reference, so the page keeps its row objects stable between draws. An update makes a new object only for the row that changed, `{ ...t, liked: true }`, and keeps the others as they were:

```ts
const like = (s: State, id: number): State => ({
  ...s,
  tracks: s.tracks.map((t) => t.id === id ? { ...t, liked: true } : t),
});
```

The template is hoisted, a function defined once, like `row` above: an inline closure, `memo("li", t.id, (t) => row(t, s.playing), t)`, is a new function on every draw and never skips, which is safe but no faster. What the row shows comes from its `data` alone: a value that the template reads from elsewhere isn't seen until the data or the template changes. Reordered rows move without being drawn again. A skipped row keeps its events, `watch`, overlays and focus as they were, since nothing in it changed.

The known cost: a skipped row isn't written again, so a value that other code put on its nodes stays until its data changes. `bench/draw_bench.ts` times a redraw with one row changed, plain rows against `memo` rows, on the fake DOM: `just bench`.

## Long lists

A list of 100,000 rows is too many nodes to draw. `windowed(rows, window, row, gap)`, from `src/windowed.ts`, draws the rows near the visible part and the ones the page keeps, in index order, and between them a gap that holds the place of the rest. `rows` is anything with a `length` and a `slice(start, end)`, which a readonly array is. `window` is `{ top, height, row, overscan, keep }`, in CSS px: the list's `scrollTop`, from its `scroll` event, its visible height, from `watch.resized`, the one height of every row, how far beyond each edge rows are drawn, and the indices drawn wherever they are. An index out of range, such as −1, keeps nothing. `row(r, index)` draws a row and `gap(height, before)` a gap, where `before` is the index of the row after it, or `length` at the end:

```ts
// A page is the rows in view, less one: how far PageUp and PageDown move the focus.
const page = (s: State) => Math.max(1, Math.floor(s.height / s.row) - 1);

const list = (s: State) =>
  h("ul", {
    class: s.compact ? "tracks compact" : "tracks",
    style: { "--row": `${s.row}px` },
    watch: { resized: ({ width, height }) => ({ type: "sized", width, height }) },
    on: { scroll: (e) => ({ type: "scrolled", top: e.currentTarget.scrollTop }) },
  }, windowed(
    s.tracks,
    {
      top: s.top,
      height: s.height,
      row: s.row,
      overscan: 4 * s.row,
      // The row with the focus, and the one being dragged.
      keep: [s.current, s.dragged],
    },
    (t, i) =>
      h("li", {
        key: t.id,
        tabindex: i === s.current ? "0" : "-1",
        "aria-posinset": i + 1,
        "aria-setsize": s.tracks.length,
        owns: ["keydown"],
        on: {
          focusin: { type: "focused", index: i },
          keydown: (e) => {
            const step = by(e.key, s);
            return step === null ? null : { type: "step", from: i, by: step };
          },
        },
        ...(i === s.current ? { focus: { when: s.asked } } : {}),
      }, memo("span", t.id, content, t)),
    (height, before) =>
      h("li", {
        key: `gap ${before}`,
        class: "gap",
        "aria-hidden": "true",
        style: { "--height": `${height}px` },
      }),
  ));

// The keys of "Focus from the state", and its `update`, with the row's index as `from`.
const by = (key: string, s: State): number | "first" | "last" | null =>
  ({
    ArrowDown: 1,
    ArrowUp: -1,
    PageDown: page(s),
    PageUp: -page(s),
    Home: "first",
    End: "last",
  } as const)[key] ?? null;
```

The gaps and rows add up to `length × row`, so the scrollbar is the whole list's. No gap is 0 high, and no two are next to each other. A gap is keyed by the row after it, so it never crosses a row: a scroll moves no row that stays drawn, and a kept row keeps its node wherever the window goes, its focus and its pointer's capture with it. That holds for scrolls, not for every edit of the list: a big edit above a kept row, such as many rows deleted, can move it past a gap. The focused row is never moved, since the renderer moves the others around it, but a dragged row that is moved loses its pointer's capture. `top` is kept between 0 and the end, so a list that shrank below the scroll draws its end. The rows have `aria-posinset` and `aria-setsize`, so a screen reader tells where a row is in the whole list; the gaps are `aria-hidden`.

The page keeps the focused row in `keep`, from its `focusin`, or a row scrolled away is removed while it has the focus, and the focus goes with it. A row the focus steps to needs no keeping before: it can be created in the draw that asks, since a row created with a new token takes the focus, as [Focus from the state](#focus-from-the-state) says. So End on 100,000 rows draws the last row, at its place after the gap, focuses it and scrolls it into view; the browser's `scroll` then brings the window to it. Home, PageUp, PageDown, a typeahead, a search hit or going to the playing track work the same way: `update` sets `current` and counts up `asked`, and the next draw keeps that row and focuses it. A dragged row is kept, so its handle keeps the pointer while the list scrolls past it.

`memo` goes on the row's content inside the `li`, not on the `li`, whose `aria-posinset` changes when a row is inserted above. Every row has the one height, and the CSS makes it so; the state chooses it and the layout, `compact`, from the width that `resized` tells, and writes it as `--row`. In the compact layout, a narrow panel or a phone, a row is always two lines tall, and a title longer than two lines is clamped:

```css
.tracks {
  overflow-y: auto;
}
.tracks > li {
  height: var(--row);
  box-sizing: border-box;
  overflow: hidden;
}
.tracks > li.gap {
  height: var(--height);
}
/* The compact layout: two lines, whether the title takes one or more. */
.tracks.compact .title {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  overflow: hidden;
}
```

Rows of measured heights, fetching rows by range, find in page over rows not drawn, and two-dimensional windows are left out. A browser's limit on an element's height puts a ceiling of about 370,000 rows of 48px. `bench/draw_bench.ts` times one scroll step of 100,000 `memo` rows: `just bench`.

## A long list in a page that scrolls

When the page scrolls, not the list, `watch.viewport` gives `windowed` its `top` and `height`. It tells `{ top, height }`: how far the viewport's top is below the element's top, `-rect.top` of its bounding rect, and the window's `innerHeight`. Above the list, `top` is negative, and `windowed` keeps it between 0 and the end. Each watching element is measured in the frame after a draw that wrote, created, moved or removed a node, or scrolled one into view for the focus, and in the frame after the window scrolls or resizes, once however many draws and events came, one rect read per element. It is told only when its `top` or `height` changed since it was last told, so the draw after its action tells nothing, and a scroll that leaves it where it was neither. An element that starts watching, as a new node or with `viewport` put back, is told anew. It may give `null`. The renderer hears the window's `scroll`, passive, and `resize` only while an element watches:

```ts
const list = (s: State) =>
  h("ul", {
    class: "tracks",
    style: { "--row": `${s.row}px` },
    watch: { viewport: ({ top, height }) => ({ type: "seen", top, height }) },
  }, windowed(
    s.tracks,
    { top: s.top, height: s.height, row: s.row, overscan: 4 * s.row, keep: [s.current] },
    (t, i) => h("li", { key: t.id, "aria-posinset": i + 1, "aria-setsize": s.tracks.length }, t.title),
    (height, before) => h("li", { key: `gap ${before}`, class: "gap", "aria-hidden": "true", style: { "--height": `${height}px` } }),
  ));
```

The list has no `overflow-y` and no `scroll` listener of its own; the rest of [Long lists](#long-lists), `keep`, the focus and the CSS of the rows, holds as it is. A sticky header covers the viewport's top, so the rows under it are drawn but hidden: `update` adds the header's height to `top`, or the overscan covers it. When content above the list changes height in a draw, the list is told its new `top` in the next frame. So is it when that content is another root on the same `frames`, such as a stack of sibling roots: a draw that wrote calls `queue.changed()`, and every renderer that has a watcher, heard through `queue.onChanged` only while it has one, measures in the next frame. With the app's `schedule` on the renderer's [frames](#a-small-page), the action of a scroll is drawn in the frame that measured it. A change without a draw is not heard, such as an image that loads above the list: the overscan covers it, or the page draws when it loads. Where there is no window, as in deno, an element that watches throws unless the `HostDocument` gives its own `viewport`, as `tests/dom.ts` does: there `doc.viewport.scroll(y)` and `doc.viewport.resize(height)` play the window's part, an element's `rect` is its place in the page, and `doc.tick()` runs the frame.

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
