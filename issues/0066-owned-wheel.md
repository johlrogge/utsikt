---
status: doing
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
