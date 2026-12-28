---
status: done
roadmap: console
---

# A wheel an element owns

From MDMA (question 1662, item 1, quoted): "A `wheel` event on `div` and `canvas`, ownable: with `owns: ["wheel"]` the listener is non-passive and an action given calls `preventDefault`; unowned it stays passive. The handler reads deltaX, deltaY, deltaMode, ctrlKey and clientX. Users: the overview strip and the editor's zoomed view (wheel and trackpad scrolling that must not scroll the page)." For MDMA #262 S2.

## Plan (the operator: yes, all three, release v0.31.0, question 1664)

- `div` and `canvas` take a `wheel` event (a `WheelEvent`), and `Owned` takes `"wheel"`: the same rule as `keydown` and `click`, so `claim` needs nothing new.
- The one new thing: a browser lets a listener stop a wheel's default only if it was added as not passive, and decides that when it is added. So the renderer adds the `wheel` listener passive unless the element owns `"wheel"`, and adds it again when that changes between draws. One place, where the listeners are added; no other event changes.
- Tests: owned, an action stops the default, `null` keeps it; unowned, the listener is passive; owning it in a later draw makes it not passive. The fake DOM records each listener's options.
- About 15 lines in src; README beside "Keys and clicks an element owns".

## Done when

- An owned wheel on a `div` and a `canvas` stops the page from scrolling when its handler gives an action, and an unowned one stays passive, tested.

## Cost

- src: +19 lines net (src/reconcile.ts +19, src/view.ts 0): `div` and `canvas` give `wheel`, and `Owned` takes `"wheel"`, so `claim` is unchanged. `HostElement` is a `HostTarget`, with `removeEventListener`. `listening` keeps each type's listener with its options; `patchEvents` adds the listener of an event in `scrollEvents` (the wheel) passive unless owned, and removes and adds it again when that changes, for every type it listens to, so also in a draw without a handler for it; the listener itself moved into `heard`. Other events' listeners are added with no options that matter (`{}`), as before.
- tests/dom.ts: an element's listeners record `passive` and `capture`, and are removed by type, listener and capture, a passive listener's `preventDefault` does nothing, and `wheel(init)` sends a wheel event.
- tests/owns_test.ts: 6 tests (owned with an action on a div and a canvas, owned with null, unowned passive, the handler's fields, owning in a later draw and back, owns changing while the handler is dropped and given again) and 3 `@ts-expect-error` lines. A paragraph in the README's owns section.
