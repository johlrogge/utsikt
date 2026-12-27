---
status: done
roadmap: behaviours
---

# A click owned as a key is: its default stopped when it gives an action

From MDMA (question 1438, quoted): "a card is an <a> (the whole card opens the album) with a play button inside it. The button's on.click handler has to call event.preventDefault() so the link doesn't follow, which is impure inside an utsikt handler. keys: "own" covers a key's default, not a click's. Could an element declare that utsikt stops its click's default (and/or propagation) when its handler gives an action, e.g. a 'click: "own"' like keys: "own"?" For MDMA #262 S5.1.

## Plan (the operator: yes, build it, question 1439)

- `clicks: "own"`, the same rule as `keys: "own"`: a `click` whose handler gives an action stops the click's default, before the action; one that gives `null` keeps it. On the elements that take a click. The same place in the renderer (`claim`) does both.
- Default only, not propagation: the card's link doesn't follow, and an enclosing element's own click action still comes, as nested click actions do now (the innermost first). A page that wants the outer one not to act gives it no action for that click.
- Not a rule for every click: a click action on a `summary`, or inside a `label`, would then stop the browser's own toggle. Only an element that says so owns its clicks.
- About 5 lines in src; tests (a button in a link: the link's default stopped when the button acts, kept when it gives null); a sentence beside `keys: "own"` in the README.

## Done when

- A button with `clicks: "own"` inside an `a` stops the link from following when its click gives an action, and keeps it when it gives `null`, tested.

## Cost

- src: +19 lines net (src/view.ts +13, src/reconcile.ts +7 −1): `Clicks` and `Clicked`, the `clicks` field and attribute, split out by `viewsOf` and kept on the mounted element; one line in `claim` beside the keydown one. 9 of them are code, the rest comments and blank lines.
- Over the plan's 5: the field goes through the same four places as `keys` (Element, Attrs, viewsOf, MountedElement), each a line or two.
- tests/clicks_own_test.ts, 5 tests and a type check per tag (`a` and `textarea` refuse `clicks`); a README paragraph with the card example beside `keys: "own"`.
