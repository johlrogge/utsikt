# Updating a project's copy of utsikt

For an agent in a project that has files marked "Copied from utsikt". Never edit a marked file. `<utsikt>` is a local clone of utsikt: the project's own `CLAUDE.md` or `README.md` should give the install command, with its path. If they don't, ask the project's operator. Run every command in the root of the project's repo.

## Which version

`git grep -n "^// Copied from utsikt "` finds the copies, with the version on line 1 of each:

```
web/src/app.ts:1:// Copied from utsikt v0.1.0. Change it there, not here.
```

`<dir>` is the part before `/src/`, here `web`. It is `.` when the path starts with `src/`. If the project's docs give an install command with other directories, use those: add them to every install below, and read `<dir>/src` and `<dir>/tests` as the directories that the copies are in.

The newest version is what this prints: `git -C <utsikt> tag --sort=-v:refname | head -n 1`.

## Update

1. Read [the section of every release](#releases) after the project's version, up to the new one.
2. Start a branch from a clean tree: `git switch -c update-utsikt`. If the project names its branches in its own way, do that instead. If you are on a feature branch for this work already, stay on it, but the tree must be clean.
3. Look for local edits, which the update would remove without a word: install the version the project already has, and read `git status --short` and `git diff`. A new file means that you named the wrong directories: remove the new files and start this step again. Only line 1 of a copy may differ. It does that without any local edit when the recipe is newer than the copies, since the recipe writes that line. Then put the files back with `git restore <dir>/src <dir>/tests`. If there was an edit, stop, and [ask for the change](#ask-for-a-change) in utsikt first.
4. Install the new version, here v0.2.0 in `web`: `just --justfile <utsikt>/justfile install v0.2.0 web`, with the two other directories after `web` if the project has them. It ends with a line like `install: utsikt v0.2.0 is in /home/me/project/web`. Copies that the new version no longer has are removed.
5. Stage the install before you change anything else: `git add -A <dir>/src <dir>/tests`.
6. Make the code changes that the release sections ask for, and [check the project](#check).
7. When the checks pass, commit the install on its own: `git commit -m "chore: update utsikt to v0.2.0"`. Commit your code changes after it.

## When install refuses

It stops before it changes anything. Never get past a refusal by editing, adding or removing a mark. After the message, `just` adds a line that the recipe failed.

| Message | What to do |
| --- | --- |
| `cd: web: No such file or directory` | `<dir>` is wrong, or must be made first. |
| `install: not in a git work tree` | Run it in the project's repo, with a `<dir>` inside it. |
| `install: no tag v9.9.9` | Compare with `git -C <utsikt> tag`. If a release is missing there, ask the operator to update the clone. |
| `install: '../ui' is not a plain relative path` | The two directories are relative to `<dir>` and inside it: no leading or trailing `/`, no part that starts with a dot, and only letters, digits, spaces and `._-` in the names. |
| `install: src is not a plain directory` | It, one of the two directories or one on the way there from `<dir>`, is a file or a link. Ask the operator; the files need real directories. |
| `install: src/view.ts exists and is not utsikt's` | An unmarked file has the name of one of utsikt's. If it is the project's own, rename it. If it is an old copy of utsikt, see [v0.1.0](#v010). |
| `install: src/view.ts has uncommitted changes` | See what they are with `git diff HEAD`. If they are an install that you have checked, commit it. If they are an edit, [ask for the change](#ask-for-a-change) in utsikt, and restore the file with the operator's OK. If the diff is empty, the copy was never committed: commit it first, with `git add -f` if git ignores it. |

## Check

Run the project's type check, tests and lint, and its build. Then open the page in a browser, type in a field, put the cursor in the middle of the text, and make the page redraw from outside the field, for example with news from the server. Typing redraws too, but that doesn't count. The text, the cursor and the focus must still be there.

Without a screen, do the same in headless chromium through its DevTools protocol: open the page itself, not in a frame, since a page may forbid that, and compare the field's text, its cursor and `document.activeElement` before and after the redraw. If you can't run this check, the update hasn't failed: tell the operator that the page is not checked in a browser.

## Go back

- **Before the commit**, when the checks fail and you can't fix it: `git restore --source=HEAD --staged --worktree <dir>/src <dir>/tests`. It also undoes your own changes in those directories. Undo the ones you made elsewhere too.
- **After the commit:** `git revert <commit>` for each commit of the update, newest first, or install the older version in the same way. Then check again.

## Ask for a change

Changes are made in utsikt and come with a release. If the project's `CLAUDE.md` names a way to reach utsikt, use it. Otherwise ask the project's operator. Pass on what is needed, which page needs it now, and the smallest example that shows it.

## Releases

### v0.31.0

- **Changed:**
  - A select (#67): `select` takes `name`, `disabled` and `change`; its `option`s take `selected: "selected" | "unselected"`. The choice follows the state, as a text field's value does: each draw chooses the option marked `selected` (the last one, if several are), or else the first. A change the state refuses is set back; a handler that gives `null` records nothing, and the next draw writes the state's choice. See Forms in `README.md`.
  - A wheel an element owns (#66): `div` and `canvas` take `wheel`, and `owns` takes `"wheel"`. Owned, a wheel whose handler gives an action stops the page from scrolling; unowned, the listener is passive, so it can't. See "Keys and clicks an element owns".
  - A `kbd` tag (#68).
  - The site (#65): what utsikt owns, a demo of ten thousand rows, Getting started read from the README.
- **Breaks:**
  - `tests/dom.ts`: an element listener records its options; a passive one's `preventDefault` does nothing, as in a browser; `removeEventListener` removes it. A select's `value` follows its options, and `choose(value)` picks one as a user does. `wheel(init)` sends a wheel event.
- **In your code:** a hand-made `wheel` listener or a `select` drawn outside utsikt can become `on: { wheel }` with `owns: ["wheel"]`, and `h("select", ...)`.

### v0.30.0

- **Changed:** the text field takes `inputmode: "decimal" | "numeric"` and `maxlength` as a number (#64).
- **Breaks:** nothing.
- **In your code:** nothing; a cast that gave a text field `inputmode` or `maxlength` can go.

### v0.29.0

- **Changed:**
  - An element owns its clicks as it owns its keys (#60, #61): `owns: ["keydown", "click"]`, typed to the events the element takes. A `keydown` or `click` in it whose handler gives an action stops the event's default, before the action; one that gives `null` keeps it. Only the default: an enclosing element's own click action still comes. A button inside a link with `owns: ["click"]` acts without the link following. See "Keys and clicks an element owns" in `README.md`.
  - `a` and `button` take `"aria-current": "page" | "location" | "true"`; left out, it is absent (#62).
  - The text field takes `type: "search"` (#63).
- **Breaks:**
  - `keys: "own"` is gone: write `owns: ["keydown"]`.
  - Tests that compare `h`'s data as a whole: an element has `owns` (undefined when left out) in place of `keys`.
- **In your code:** replace every `keys: "own"` with `owns: ["keydown"]`. A click handler that called `event.preventDefault()` to stop a link or another default can give its action and own the click instead.

### v0.28.0

- **Changed:** canvas (#59). `h("canvas", { paint: paint(draw, data) })`: `draw(g, data, size, last)` draws in CSS pixels on a reset canvas, and what it returns comes back as `last` at its next paint, `undefined` the first time and for a new node. The renderer paints when `draw` or `data` changes by reference, as `memo` decides, and when the canvas changes size; it owns the canvas's `width`, `height` and `devicePixelRatio`. A draw that throws is tried again at the next draw that reaches the canvas, and doesn't stop the other canvases. Pointer input goes through `on` and `capture`; `role: "img"` takes an `aria-label`. See "Canvas" in `README.md`.
- **Breaks:**
  - A project's own `HostViewport` needs `devicePixelRatio`. A browser's `window` has it.
  - `tests/dom.ts`: an element has `width`, `height`, `getContext("2d")`, which gives a recording context, `drawn` (what it recorded, `width` and `height` sets included) and `hasContext`; `doc.viewport.devicePixelRatio` is 1 unless set.
- **In your code:** CSS must give a canvas both a width and a height: without them it grows on a high-density screen. Keep `draw` defined once and `data` the same reference until it changes, as for `memo`.

### v0.27.0

- **Changed:**
  - A viewport watcher told after a sibling root's draw (#57): `Frames` has `changed()` and `onChanged(listener)`, which gives its unsubscribe. A renderer whose draw changed something calls `changed()`, and every renderer on the same queue with `watch.viewport` measures in the next frame, so a root above a list that changes height moves the list's window. A renderer listens only while it has watchers.
  - Stop an app and its root (#58): `start` returns `{ dispatch, stop }`. `stop()` drops every later action, effect dispatch and scheduled draw, and draws the host's empty screen at once, which releases the root's observers, listeners, frame loops, overlays, `outside` inert and its queue subscription. The focus inside the root goes to the body. Effects later in the same step as `stop()` still run; their dispatches do nothing. See "A small page" in `README.md`.
- **Breaks:**
  - `start` returns `{ dispatch, stop }`, not the dispatch: take `.dispatch`.
  - `Host` needs `empty: Screen`: `empty: []` for utsikt's views.
  - A project's own `Frames` needs `changed` and `onChanged`; `frames()` has them.
  - `tests/dom.ts` is unchanged.
- **In your code:** `const { dispatch } = start(…)`, and `empty: []` in the host. A page of several roots puts them on one `frames()` queue, and stops a root with its `stop`.

### v0.26.0

- **Changed:**
  - Pass on only a change (#53, #56). `start` calls `view` only when `update` gives a new state, by `===`. An action that keeps the state draws the same screen, and the renderer, given the views of its last completed draw, only writes back the elements an event acted on: a refused keystroke, a refused `change` commit, a `details` the state didn't open. A full draw does that write-back too, also in rows that `memo` skips, so the old cost of a `memo` row, what the user typed staying in it, is gone. A draw measures `watch.viewport` only when it wrote, created, moved or removed something, or scrolled an element into view for the focus. See Forms and "A small page" in `README.md`.
  - One frame queue (#54): `frames()`, in the new `src/frame.ts`, gives `{ next, draw }`. Give the renderer `{ frames: queue }` and `start` `schedule: queue.draw`, and an action from a measure or an autoscroll step is drawn in the frame that made it. See "A small page" in `README.md`.
  - Focus the renderer moves on its own doesn't scroll the page (#55): after a removed element, into an opening overlay (also Tab from outside a modal) and back to the opener. Focus asked from the state still scrolls to the nearest edge; Tab inside a modal scrolls as the browser's own.
- **Breaks:**
  - A `view` that reads anything outside the state, such as the time, isn't called again for an action that keeps the state.
  - A host that gives the renderer the same views array again, to undo what other code did to the DOM, gets only the acted elements written back.
  - `watch.viewport` isn't measured after a draw that changed nothing; a host that drew to have it measured after a layout change of its own needs a `scroll`, a `resize` or a draw that changes something.
  - A page autoscroll measures `watch.viewport` in its own frame, and a page with the shared queue draws a frame's actions in that frame: tests that count frames may shift.
  - `tests/dom.ts` is unchanged; a project copies the new `src/frame.ts` with `just install`.
- **In your code:** use the shared queue in the page's mount, as in "A small page" (`schedule: (draw) => requestAnimationFrame(draw)` still works, a frame later). A skip of same-state draws in the page's own mount can go. To refuse input, return the same state: the field is put back.

### v0.25.0

- **Changed:**
  - Focus from the state on an element the draw creates (#51): a created element with `focus: { when }` takes the focus when its token was never drawn before. The renderer remembers every token it has drawn, so a list drawn anew, or hidden and shown again, with old tokens leaves the focus where it is. Not on the first draw. Use one counter in the state as the token. See "Focus from the state" in `README.md`.
  - A viewport watcher told after a draw (#52): `watch.viewport` is measured in the frame after every draw, scroll and resize, and told only when its `top` or `height` changed; an element that starts watching is told whatever its values. Content above a list that changes height in a draw now gives the list its new `top`.
- **Breaks:**
  - A created element whose `when` token is new now takes the focus, where before it didn't. A page that gave new elements a fresh token without meaning to move the focus, such as a token per row, moves it now.
  - `watch.viewport` no longer gives an action for a scroll or resize that leaves `top` and `height` as they were.
- **In your code:** a list whose focus steps to a row that isn't drawn yet can drop its own scheduled focus action, and its `keep` can shrink to the current and the dragged row: see "Long lists" in `README.md`.

### v0.24.0

- **Changed:** drag autoscroll on a page that scrolls (#50): `autoscroll: { edge, scrolled, scrolls: "page" }` scrolls the window while the pointer is within `edge` px of the viewport's top or bottom, and gives `scrolled(by)` as for an element. `"self"`, the default, scrolls the element as before. One dragged list with `"page"` at a time. See "Autoscroll" in `README.md`.
- **Breaks:**
  - A project's own `viewport` on its `HostDocument` needs `scrollY` and `scrollTo(x, y)` too. A browser's `window` has them.
  - `tests/dom.ts`: `getBoundingClientRect` gives a rect whose sides are getters, as a browser's `DOMRect`, so a spread of it gives nothing: read its sides by name. `doc.viewport` has `scrollTo` and `pageHeight`, endless unless set, and fires `scroll` only when the page moved.
- **In your code:** a list in a page that scrolls (see v0.23.0) gives its drag's `autoscroll` `scrolls: "page"`.

### v0.23.0

- **Changed:**
  - A windowed list in a page that scrolls (#49): `watch.viewport: ({ top, height }) => A | null` on any element gives, once per frame on the window's scroll and resize and once when it starts watching, how far the viewport's top is below the element's top and the viewport's height: what `windowed`'s `Window` takes. Only scroll and resize are heard. See "A long list in a page that scrolls" in `README.md`.
  - The updated logo (#48), in the README and the docs site. Nothing a project copies.
- **Breaks:**
  - A project's own `HostDocument` may give a `viewport` (`innerHeight`, `addEventListener`, `removeEventListener`); without one the renderer uses the browser's `window`, and throws when something watches `viewport` and there is no window, as in deno.
  - `tests/dom.ts`: `doc.viewport` has `innerHeight`, `scrollY`, `scroll(y)` and `resize(h)`, and an element's `getBoundingClientRect` subtracts the window's `scrollY` from its `rect`, which is now its place in the page. Nothing changes while the window isn't scrolled.
- **In your code:** a long list in a page that scrolls keeps `top` and `height` from `watch.viewport` in the state, in place of `scroll` and `watch.resized`.

### v0.22.0

- **Changed:**
  - A modal makes named elements outside the root inert (#24): `renderer(root, doc, dispatch, { outside: ["nav", "status"] })` takes element ids. While a modal is open the renderer sets `inert` on them, and clears it when the last one closes, also if the page had set it: the renderer is their one owner, and they must stay the same nodes while a modal is open. A named id that is missing throws when a modal opens, after the modal has the focus. See "Dialogs and menus" in `README.md`.
  - A column resizer (#36): a `div` takes `role: "separator"`, `aria-orientation` and `aria-valuenow`, `aria-valuemin` and `aria-valuemax` as numbers. See "Column resizer" in `README.md`: the pointer and the keys give data, and `update` clamps every width in one place.
- **Breaks:**
  - A project's own `HostDocument` needs `getElementById(id)`, giving an element with `inert`, or `null`. A browser's `document` has it.
  - `tests/dom.ts`: `inert` is reflected as the attribute, and `getElementById` gives the first element in document order with that id.
- **In your code:** a page whose root isn't the whole document passes `outside` in its `mount`.

### v0.21.0

- **Changed:** long lists drawn in part (#40). `windowed(rows, window, row, gap)`, in the new `src/windowed.ts`, draws the rows near the viewport and the rows the page keeps, and one `gap` between runs, an `li` with `aria-hidden` keyed by the row after it. `rows` is anything with `length` and `slice`, which a readonly array is. `ul` gives `scroll`; `li` takes `aria-setsize` and `aria-posinset`. See "Long lists" in `README.md`. Row heights are fixed, one per list.
- **Breaks:** nothing. A project copies the new `src/windowed.ts` with `just install`.
- **In your code:** a list of thousands of rows keeps its `top` (from `scroll`) and `height` (from `watch.resized`) in the state, and keeps every row a key moves the focus to: a row must be drawn in the draw before the one that gives it the focus.

### v0.20.0

- **Changed:** `memo(tag, key, template, data)` (#33). It is matched among its siblings by tag and key, as a plain element with that key; when `template` and `data` are the same references as at the last draw, the draw skips its whole subtree, and otherwise it draws `template(data)` as usual. See "Big lists: keep rows stable" in `README.md`: keep row objects stable between draws, and hoist the template. `just bench` times a redraw of 60, 1,000 and 10,000 rows, plain and with `memo`.
- **Breaks:**
  - `h()` carries its tag in its type, `Element<A, T>`. A variable or array inferred from one tag no longer takes another: `let v = h("li", {}); v = h("div", {})` is a type error. Annotate it `View<A>` or `Element<A>`.
  - A `memo` template must return an element of the memo's tag, so annotate it `Element<A, "li">` or leave it inferred, not `View<A>`.
  - `tests/dom.ts`: `doc.touches` counts attribute reads and writes and child inserts and removes; sibling and parent lookups are faster, with the same behaviour.
- **In your code:** a big list can wrap each row's content in `memo`. An overlay on a template's own root doesn't give it a new node, so put a menu or modal on an element inside the row.

### v0.19.0

- **Changed:** focus driven by state (#46). `focus: { when: token }` on `input`, `textarea`, `button`, `div` and `li`: a draw that keeps the element and finds its token changed gives it the focus, with `preventScroll`, and scrolls it into view with `block: "nearest"`. A new element doesn't ask. The last element that asks, in document order, wins, never one behind an open modal; one that can't take the focus is skipped. See "Focus from the state" in `README.md`, with a list-keys recipe.
- **Breaks:**
  - A project's own `HostElement` needs `scrollIntoView(options)`, and its `focus` takes options.
  - `"on-create"` and `"select-on-create"` focus with `preventScroll`, then scroll to the nearest edge, and a field created behind an open modal no longer takes the focus.
  - `tests/dom.ts`: elements record `focusCalls` and `scrolls`.
- **In your code:** list keys that call `element.focus()` and `scrollIntoView` themselves can give a step action and put `focus: { when }` on the current row.

### v0.18.1

- **Changed:**
  - `ul` and `ol` give the pointer events, as `div` and `li` do, and so take `capture: "pointer"` too. The swipe recipe's list handlers type-check as written.
  - The swipe recipe keeps a scroll a scroll: while no row has the touch, a move more than 10px down and more down than across makes it a scroll, and no row takes it after that. One field, `by: { row } | "scroll" | null`, says what has the touch, and `update` decides it, so a draw that comes late can't let a row take a scroll.
- **Breaks:** `on` with any key on a tag that gives no events, such as `p` or `a`, is a type error, and so is `on: {}`; it compiled before and added the listener (#41). `on: undefined` still compiles.
- **In your code:** move such a handler to a tag that gives the event. A page that copied the swipe recipe takes the new one.

### v0.18.0

- **Changed:**
  - `capture: "pointer"` also captures on the first `pointermove` whose handler gives an action while a button is pressed, unless the element already holds the pointer. A row can then capture only once a swipe starts, so a tap on a button inside it stays a click.
  - The README's swipe recipe is rebuilt on it: the list records where a press starts, and the row captures past the slop, from anywhere in the row, buttons included.
  - The drag recipe puts `pointerup`, `pointercancel` and `lostpointercapture` on every handle, so a press released before the next draw ends the drag.
- **Breaks:**
  - A page with `capture: "pointer"` whose `pointermove` gives an action while pressed, and which didn't capture on the press, now captures on that move.
  - A project's own `HostElement` needs `hasPointerCapture(pointerId)`.
  - `tests/dom.ts`: `pointer()` gives `buttons`; capturing a pointer that isn't pressed does nothing, as in a browser; moving the capture gives the old holder `lostpointercapture`.
- **In your code:** a page that copied the swipe recipe takes the new one; one that copied the drag recipe adds the three end handlers to every handle.

### v0.17.0

- **Changed:** drag to reorder, for MDMA's track lists. See "Drag to reorder" in `README.md`: a recipe with no code of its own, on three new pieces.
  - The overlay kind `"gesture"`, drawn on the element of a gesture while it lasts: Esc gives its `close`; it takes no focus, keeps its node, doesn't close on a click outside and traps no Tab. Tab in a modal stays in the modal under a gesture or a menu.
  - `autoscroll: { edge, scrolled }` on the scrolling element while a drag lasts: near its top or bottom edge utsikt scrolls it each frame and gives `scrolled` with the distance.
  - An `li` can be an overlay.
  - Every field that isn't an attribute (`overlay`, `focus`, `capture`, `keys`, `watch`, `autoscroll`, `style`) takes an explicit `undefined`, so a view can write `autoscroll: s.drag ? { … } : undefined`.
- **Breaks:**
  - A test that compares what `h` gives with `deepEqual` needs `autoscroll: undefined` in each element.
  - A project's own `HostElement` needs `getBoundingClientRect()` and `scrollTop`; its own `HostDocument` may give `frame`, else the renderer uses `requestAnimationFrame` on first use.
  - `keyed(event, top)` from `overlay.ts` is now `keyed(event, overlays)`, with the whole stack.
  - `tests/dom.ts`: `scrollTop` clamps to `scrollHeight - clientHeight`; the document has `frame`, `frames` and `tick()`; `pointer()` takes `button`.
- **In your code:** nothing else to change.

### v0.16.0

- **Changed:** `keys: "own"` on `div`, `li`, `input` and `textarea`: a `keydown` whose handler gives an action stops the key's default, before the action; one that gives `null` keeps it. Without the field nothing changes. See "Keys a row owns" in `README.md`.
- **Breaks:** a test that compares what `h` gives with `deepEqual` needs `keys: undefined` in each element.
- **In your code:** a handler that calls `event.preventDefault()` for a key it acts on can drop the call and set `keys: "own"` on its element.

### v0.15.0

- **Changed:** gestures and observers, for MDMA's track rows. `div`, `li`, `span` and `button` give `pointerdown`, `pointermove`, `pointerup`, `pointercancel` and `lostpointercapture`; a handler reads its own event and its own `currentTarget`'s rect. `capture: "pointer"` on those tags captures the pointer when a `pointerdown` gives an action, before the action. Every element takes `watch: { resized, shown }`: its size, and its coming into view, as actions, from one ResizeObserver and one IntersectionObserver that the renderer owns. See "Swipe to remove" and "Size and visibility" in `README.md`.
- **Breaks:**
  - A test that compares what `h` gives with `deepEqual` needs `capture: undefined` and `watch: undefined` in each element.
  - A project with its own `HostElement` needs `setPointerCapture(pointerId)`. Its own `HostDocument` may give `observers`, else the renderer uses the browser's on first use.
  - `tests/dom.ts`: elements have `pointer(type, init)`, `rect`, `captured`, `size` and `inView`; the document has `pointers`, `observers`, `resize`, `show` and `deliver`. Capture follows the browser: a touch is captured by its target, and a removed node lets go of its pointer.
- **In your code:** nothing else to change.

### v0.14.0

- **Changed:** for rows that are a focus unit. `li` and `div` take `tabindex` `"0"` or `"-1"`, and give `click`, `keydown` and `focusin`. `role` takes `"button"`. Every element takes `title`, `aria-haspopup` (`"menu"` or `"dialog"`) and `aria-keyshortcuts`. `button` takes `tabindex: "-1"` and `aria-disabled`. Where utsikt moves the focus itself, when an overlay opens or a focused element is removed, it takes the first element in the Tab order, and one with `tabindex="-1"` only when there is none.
- **Breaks:** only tests that read `tests/dom.ts` closely: `focus()` now gives `focusout` to the element it leaves, and `focus` and `focusin` to the one it enters.
- **In your code:** nothing to change.

### v0.13.0

- **Changed:** the tag `i`, for text in another voice.
- **Breaks:** nothing.
- **In your code:** nothing to change.

### v0.12.0

- **Changed:** for forms and covers. Text inputs and `textarea` take `placeholder`, and give `blur`. `button` takes `"aria-expanded"`. `focus: "on-create"` or `"select-on-create"` on an `input`, `textarea` or `button` gives it the focus when a draw creates it, with its text selected for the second. Each draw moves the focus at most once: to such an element, else to a new overlay's first one, else back after a removal. `style` takes custom properties only, `{ "--hue": "212" }`, written with `style.setProperty`; a name without `--`, or a value the browser refuses, throws. Any element takes `"aria-hidden": "true"`, and `img` gives `error`.
- **Breaks:**
  - A test that compares what `h` gives with `deepEqual` needs `focus: undefined` and `style: {}` in each element.
  - A project with its own `HostElement`, such as an in-memory DOM of its own, needs `style` with `getPropertyValue`, `setProperty` and `removeProperty`; `select()` is optional. `tests/dom.ts` has them.
  - In `tests/dom.ts`, `focus()` and `type()` give the element they leave a `blur`, and `type()` no longer gives the focus to a field that can't have it. Elements have `blur()`, `select()` with `selection`, and `style` (a `FakeStyle`, which trims a value and ignores one a browser would refuse).
- **In your code:** nothing else to change. A host should draw after `dispatch` returns, as `start()` does, since a blur may now come in the middle of a draw.

### v0.11.0

- **Changed:** a click outside a menu closes it even when the page stops the click, as a drag handle may. The close comes right after the action of the element clicked, or at once when it has none; with click actions nested, the innermost one's comes before it. `div` and `section` take `tabindex: "-1"`, so a menu with nothing enabled in it has the focus itself. Focusing an overlay tries what is inside before the overlay, and Tab in a modal passes by `tabindex="-1"`. The renderer adds 2 listeners to the document while an overlay is open, not 3. utsikt doesn't stop an Esc it turned into `close`.
- **Breaks:** only tests that read `tests/dom.ts` closely: a `FakeEvent` has `stopPropagation()` and `stopImmediatePropagation()`, which stop it as a browser does, and a listener removed during an event no longer makes the next one be skipped. A test that counts the document's listeners counts 2.
- **In your code:** nothing to change. A menu that shows "Loading…" with nothing enabled can take `tabindex: "-1"`.

### v0.10.0

- **Changed:** an attribute that is on or off takes two words instead of a boolean: its own name for on, and a word for off. Text and file inputs take `disabled`.
- **Breaks:** every `true` or `false` given to one of these attributes, which no longer compiles:

| Attribute | On (was `true`) | Off (was `false`) |
| --- | --- | --- |
| `disabled` | `"disabled"` | `"enabled"` |
| `readonly` | `"readonly"` | `"editable"` |
| `required` | `"required"` | `"optional"` |
| `multiple` | `"multiple"` | `"single"` |
| `open`, on `details` | `"open"` | `"closed"` |

- **In your code:** run `just check` and change each line it names, with the table. A boolean in the state becomes a word where it reaches the view, as in `disabled: s.uploading ? "disabled" : "enabled"`, or the state keeps the word itself. `aria-*` states and `spellcheck` keep HTML's own `"true"` and `"false"`. Reading the node, as `e.currentTarget.open` in a `toggle`, still gives the browser's boolean.

### v0.9.0

- **Changed:** forms. The tag `form` needs an `on.submit` action, and utsikt always prevents its default, so Enter saves and a page never loads. `button` takes `type: "submit"`. A text `input` takes `type` (`"text"` or `"password"`), `required`, `pattern`, `title`, `spellcheck` (`"true"` or `"false"`) and the `autocomplete` values `"username"`, `"current-password"` and `"new-password"`. An `input` with `type: "file"` takes `accept`, `multiple` and `required`, has no `value`, and gives `change`.
- **Breaks:** only a test that writes a file field's value: `tests/dom.ts` now throws on it, as browsers do, unless the value is `""`.
- **In your code:** nothing to change. A form, and a file field that a new `key` clears after a save: see "Forms" in `README.md`.

### v0.8.0

- **Changed:** the tags `dl`, `dt` and `dd`, for a description list.
- **Breaks:** nothing.
- **In your code:** nothing to change. A list of names and values:

```ts
h("dl", { class: "kv" }, h("dt", {}, "Node"), h("dd", {}, "mdma-stage2"));
```

### v0.7.1

- **Changed:** a renderer adds its listeners to the document only while an overlay is open, and removes them when the last one closes. Before, each renderer left three listeners there for good, and with them its tree. A page that is dropped with no overlay open now leaves nothing behind; draw it empty first, with `draw([])`, if one may be open.
- **Breaks:** only a project with its own `HostDocument`, such as an in-memory DOM of its own: it needs `removeEventListener(type, listener, options?)`. `tests/dom.ts` has it.
- **In your code:** nothing to change. A page that mounts a new renderer on each visit can draw the old one empty before it drops it.

### v0.7.0

- **Changed:** dialogs and menus. `overlay: { kind: "modal" | "menu", close: action }` on a `div` or a `section` puts it on top: opening it focuses the first element inside, Esc gives `close` for the top one, Tab stays inside a modal, the page behind a modal gives no actions, a click outside a menu gives its `close`, and closing gives the focus back to the element that opened it. The new file `overlay.ts` has the types. `role` takes `"dialog"`, `"alertdialog"`, `"menu"` and `"menuitem"`, and there is `"aria-modal": "true"`. `role` also takes `"list"` and `"listitem"`, and there is the tag `small`. An element made by `h` has an `overlay` field, `undefined` without one.
- **Breaks:** only a project with its own `HostDocument`, such as an in-memory DOM of its own: it needs `addEventListener(type, listener, options)`, where `options` may be `{ capture: true }`. `tests/dom.ts` has it, and the new `click()` on an element and `press(key, held)` on the document, which send the event up to the document. A test that compares what `h` gives with `deepEqual` needs `overlay: undefined` in it.
- **In your code:** nothing to change. A dialog or menu that handles Esc, focus and outside clicks by hand can be an overlay instead: see "Dialogs and menus" in `README.md`. Its close action must be safe to give twice.

### v0.6.0

- **Changed:** the SVG tag `rect`, with `x`, `y`, `width` and `height` as text and an optional `fill`, and `viewBox` on `svg`.
- **Breaks:** nothing.
- **In your code:** nothing to change. A drawing in its own units, such as a QR code with one unit to a module:

```ts
h(
  "svg",
  { viewBox: "0 0 29 29" },
  h("rect", { x: "3", y: "4", width: "1", height: "1" }),
);
```

### v0.5.0

- **Changed:** when a draw removes the element that has the focus, the focus goes to the nearest element that can have it: after the removed one, then before it, then the same one level up. Before, it went to the body. And the new file `keys.ts` has `onKey`, which turns shortcuts such as `"Mod+Enter"` into a `keydown` handler. `Mod` is Ctrl or Cmd, so a shortcut works on a Mac too. A shortcut matches when its modifiers, and no others, are held.
- **Breaks:** only a project with its own `HostElement`, such as an in-memory DOM of its own: it needs `focus()`. `tests/dom.ts` has it, and gives the focus only to a field, a button, a link or an element with a tabindex. A test that expected the focus to be gone after a removal now finds it on a neighbour.
- **In your code:** nothing to change. A page with its own check of Ctrl+Enter can use `onKey` instead:

```ts
import { onKey } from "./keys.js";

h("textarea", {
  name: "answer",
  value: draft,
  on: {
    input: (event) => ({ type: "typed", text: event.currentTarget.value }),
    keydown: onKey({ "Mod+Enter": { type: "send" } }),
  },
});
```

### v0.4.0

- **Changed:** a page survives an `update` or a `view` that throws. A throwing `update` keeps the state and runs no effects; a throwing `view` leaves the last good page on screen. The next action tries again. A draw that throws part way is set right by the next draw. The error goes to the new, optional `report` on the host, or to `console.error` without it.
- **Breaks:** only code that counted on an error coming out of `dispatch`, or out of the scheduled draw, such as a test with `assert.throws`. It now goes to `report`.
- **In your code:** nothing to change. To show an error on the page, give the host a `report`, and keep it from throwing itself:

```ts
start(app, {
  mount,
  run,
  schedule: (draw) => requestAnimationFrame(draw),
  report: (error) => {
    console.error(error);
    banner.textContent = "Something went wrong; the page may be out of date.";
  },
});
```

### v0.3.0

- **Changed:** the tags `h3` to `h6`, `ol`, `pre`, `code`, `em`, `strong`, `blockquote` and `hr`, which markdown needs. On `a`, `rel="noopener noreferrer"` and `referrerpolicy="no-referrer"`, and no other values.
- **Breaks:** nothing.
- **In your code:** nothing to change. A link to another site, that opens apart from the page and tells it nothing:

```ts
h("a", {
  href: url,
  target: "_blank",
  rel: "noopener noreferrer",
  referrerpolicy: "no-referrer",
}, text);
```

### v0.2.1

- **Changed:** an `option` with an empty value and a text has the empty value from the first draw. Before, it had its text as value until the second draw.
- **Breaks:** nothing.
- **In your code:** nothing to change.

### v0.2.0

- **Changed:** the tags `b`, `svg` and `use`. The attributes `aria-label` and `aria-busy` on every tag, `aria-pressed` on `button`, and `role="group"`. The recipe can install into [other directories](README.md#use-it-in-a-project) than `src` and `tests`.
- **Breaks:** only a project with its own `HostDocument` or `HostElement`, such as an in-memory DOM of its own. `createElementNS` replaces `createElement`, and elements have `namespaceURI`. `tests/dom.ts` has both.
- **In your code:** nothing to change.

A button with an icon, that is pressed or not. The aria states are text, `"true"` or `"false"`. The page's HTML has the icon as a `<symbol id="star">`, and its CSS gives the `svg` a size:

```ts
h("button", {
  type: "button",
  "aria-label": "Favourite",
  "aria-pressed": `${favourite}`,
  on: { click: { type: "favourite" } },
}, h("svg", { class: "icon" }, h("use", { href: "#star" })));
```

### v0.1.1

- **Changed:** line 1 of each copy points to this file.
- **Breaks:** nothing.
- **In your code:** nothing to change. Before and after, in the copies:

```
// Copied from utsikt v0.1.0. Change it there, not here.
// Copied from utsikt v0.1.1. Change it there, not here. To update, read UPDATING.md there.
```

### v0.1.0

- **Changed:** the first release. The rest is for a project that has its own earlier copy, without marks.
- **Breaks:** install refuses while the old copies are there. Delete `app.ts`, `reconcile.ts` and `view.ts`, and the old in-memory DOM, before the first install. If they had changes of the project's own, ask for those first.
- **In your code:** import from where the new files are, `src/` and `tests/dom.ts`. Any `data-*` attribute with a text value works on every tag, so names no longer need to be added to `view.ts`, but a number must be made text:

```ts
h("li", { "data-row": 7 }, "Seven"); // before, if your copy allowed it
h("li", { "data-row": "7" }, "Seven"); // after
```
