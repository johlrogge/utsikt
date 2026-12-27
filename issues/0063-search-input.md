---
status: done
roadmap: console
---

# A search field

From MDMA (question 1448, quoted): "utsikt's text input doesn't accept type: "search", so the console's narrowing bar casts it ("search" as "text") to keep <input type="search"> (browsers give it a clear button and Esc behaviour, and MDMA's measuring harnesses select it). Could the text field take type: "search" (and maybe "email"/"url")? Not blocking." For MDMA #262 S5.3a.

## Plan (the operator: yes, into v0.29.0, questions 1446 and 1449)

- `TextInput`'s `type` takes `"search"` beside `"text"` and `"password"`: the same value and `input` rules. `email` and `url` wait for a page that uses them.
- The browser's clear button fires `input` with an empty value, which the field already handles; tested.
- One line in src/view.ts; a test; the README's field list.

## Done when

- An input with `type: "search"` type-checks without a cast, and its clear (an `input` with an empty value) gives the field's action, tested.

## Cost

- src: +1 −1 lines (src/view.ts): `TextInput`'s `type` takes `"search"`.
- tests/reconcile_test.ts: 1 test, a search field drawn without a cast whose clear (an `input` with an empty value) gives the field's action. A README paragraph in Forms on the text field's types.
