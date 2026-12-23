---
status: done
---

# A keydown that gives an action stops the key's default

Asked by MDMA (question 868), for its track rows: a row's keydown takes Enter, Space, Alt+Up/Down, Shift+Enter, P, E and others, and must stop their default (Space scrolls, Alt+Up may move the page). Today its handler calls `event.preventDefault()` itself, the one impure call in its utsikt code. A key the handler gives no action for (`null`), such as Alt+Up on the first row, keeps its default.

utsikt already does this for `submit`, which always stops its default, and for Tab inside a modal.

## To decide

- **Implicit**: every `keydown` whose handler gives an action stops the default. One rule, nothing to write. But a handler that both acts and wants the default kept (a text field that notes Enter and still lets it through, a key that only records Tab) can no longer have both; it is a change for every page.
- **Explicit**, as `capture: "pointer"` is: a field on the element, e.g. `keys: "own"`, under which a keydown that gives an action stops the default. Nothing changes for pages that don't set it.

Recommendation: explicit, for the same reason as capture: nothing a page didn't ask for, and no difference between tags.

## Done when

- A row's keydown that gives an action stops the default; one that gives `null` leaves it; tested in memory with `defaultPrevented` in `tests/dom.ts`.
- A README line under focusable rows.

Size: about 5 lines in `src`, a few in `tests/dom.ts` if `defaultPrevented` is missing there.

Decided by the operator (question 869): explicit field.

Done: `keys: "own"` on `div`, `li`, `input` and `textarea`; a keydown that gives an action stops its default, one that gives `null` keeps it. Tested in `tests/keys_own_test.ts`, README under Swipe to remove.
