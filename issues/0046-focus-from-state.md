---
status: open
---

# Focus, and scroll into view, driven by state

Asked by MDMA (question 988), quoted as data:

> our list keys (arrows, j/k, Home/End) move focus between rows with element.focus() and scrollIntoView from page code, outside utsikt. Clean would be a row-key handler giving a step action and utsikt focusing the row that state names. utsikt's focus is only on-create today. Can utsikt give a focus (and scroll-into-view) driven by state?

## To design

`focus` is `"on-create"` or `"select-on-create"` today. A state-driven form must not steal the focus back on every draw after the user clicked elsewhere, so it fires on a change, not on presence: for example the view names the focused row with a token (the row's key and a counter in the state), and utsikt focuses the element when the token is new, with `scrollIntoView({ block: "nearest" })`. Needs the architect, and the operator's OK.
