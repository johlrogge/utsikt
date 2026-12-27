---
status: done
roadmap: console
---

# inputmode and maxlength on the text field

From MDMA (question 1457, quoted): "the filters sheet's BPM fields need inputmode ("decimal"/"numeric") and maxlength on a text input; utsikt's text field takes neither, so MDMA casts them in one place. Could the text field take inputmode and maxlength? Not blocking." For MDMA #262 S5.3b.

## Plan (the operator: yes, build and release v0.30.0, question 1458)

- `TextInput` takes `inputmode?: "decimal" | "numeric"` and `maxlength?: number`, as the `textarea`'s `rows` is a number. Other `inputmode` words (`tel`, `email`, `url`, `search`, `none`) wait for a page that uses them.
- About 2 lines in src/view.ts; a test that both are drawn and removed when left out; the README's field paragraph.

## Done when

- A text field with `inputmode: "decimal"` and `maxlength: 3` type-checks without a cast and is drawn with both, tested.

## Cost

- src: +2 lines (src/view.ts): `TextInput` takes `inputmode` and `maxlength`.
- tests/reconcile_test.ts: 1 test, a text field drawn with `inputmode="decimal"` and `maxlength="3"` that loses both when the view leaves them out, and 2 `@ts-expect-error` lines. A sentence in the README's Forms paragraph on the text field.
