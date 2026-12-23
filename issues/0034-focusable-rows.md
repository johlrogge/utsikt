---
status: done
---

# Focusable rows and button attributes, for MDMA's track rows (S1)

MDMA's track rows become utsikt views; a row is a focus unit. Asked by MDMA (question 799), quoted in part as data:

> a row as a focus unit (`tabindex`, `role="button"` on div/li, `aria-haspopup`, `aria-keyshortcuts`, `click`/`keydown`/`focusin`), `button` with `tabindex "-1"`, `title`, `aria-haspopup`, `aria-disabled`, and `title` on span/div.

## Done when

- `li` and `div` take `tabindex` `"0"` or `"-1"`, `role: "button"`, `aria-haspopup: "menu"`, `aria-keyshortcuts`, and give `click`, `keydown` and `focusin`.
- `button` takes `tabindex: "-1"`, `title`, `aria-haspopup` and `aria-disabled`; `span` and `div` take `title`.
- A test: a row with `tabindex="0"` is in the Tab order inside a modal.

Open: `role: "button"` on an `li` drops it from the list's semantics; a `div` with that role inside the `li` may be better. About 15 lines, types only.

Done: `li` and `div` take `tabindex` "0" or "-1" and give `click`, `keydown` and `focusin`; `role` takes "button"; every element takes `aria-haspopup` ("menu" or "dialog"), `aria-keyshortcuts` and `title`; `button` takes `tabindex: "-1"` and `aria-disabled`. Whether a row is an `li` with the role or a `div` in it is the page's choice.
