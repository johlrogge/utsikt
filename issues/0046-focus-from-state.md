---
status: doing
---

# Focus, and scroll into view, driven by state

Asked by MDMA (question 988), quoted as data:

> our list keys (arrows, j/k, Home/End) move focus between rows with element.focus() and scrollIntoView from page code, outside utsikt. Clean would be a row-key handler giving a step action and utsikt focusing the row that state names. utsikt's focus is only on-create today. Can utsikt give a focus (and scroll-into-view) driven by state?

## To design

`focus` is `"on-create"` or `"select-on-create"` today. A state-driven form must not steal the focus back on every draw after the user clicked elsewhere, so it fires on a change, not on presence: for example the view names the focused row with a token (the row's key and a counter in the state), and utsikt focuses the element when the token is new, with `scrollIntoView({ block: "nearest" })`. Needs the architect, and the operator's OK.

## Design (architect)

`focus: { when: token }` on `input`, `textarea`, `button`, `div` and `li`. A draw that keeps the element and finds `when` changed since the draw before gives it the focus, with `preventScroll`, and scrolls it into view with `block: "nearest"`. A new element starts with its token and doesn't ask, so an element drawn anew never takes the focus back from the user. The token lives in the view, so the state names the row, and nothing names a missing one.

It shares one slot with `on-create`: the last element named in document order wins, never one behind an open modal; then a new overlay's first element; then the focus going back after a removal. An element that can't have the focus is skipped, and the next rule applies.

A page's list keys: rows with a roving tabindex and `keys: "own"`; `keydown` gives `{ type: "step", from: row.key, by }`; `update` sets `current` and counts `asked`; the view puts `focus: { when: s.asked }` on the current row.

Rejected: a focus field beside the views (needs ids unique on the page, changes the `Screen` type), and a focus effect from `update` (needs a renderer API, and the state no longer names the row).

Cost: about 25 lines in `src`. Breaks: `HostElement` gains `scrollIntoView` and `focus(options)`.

For the operator: whether a new element asks; the name `when`; `on-create` also with `preventScroll` and the nearest edge; a created field behind an open modal no longer takes the focus; skip or throw for an element that can't have the focus.

## Decided (operator, q995)

Build it. A new element doesn't ask. The name is `when`. `on-create` takes the same behaviour: `preventScroll`, then the nearest edge, and never behind an open modal. An element that can't have the focus is skipped.
