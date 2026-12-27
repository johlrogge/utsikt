---
status: done
roadmap: console
---

# aria-current on links and buttons

From MDMA (question 1445, quoted): "utsikt's <a> takes no aria-current, so the console's rail can no longer tell a screen reader which playlist is the current page (it was aria-current="page" in the DOM version), and the library's tabs, which navigate, could be links with aria-current="page" instead of aria-pressed buttons. Could a and button take aria-current ("page" | "true" | "location" | absent)? Not blocking; MDMA merges with data-current meanwhile." For MDMA #262 S5.2.

## Plan (the operator: yes, into v0.29.0, questions 1446 and 1449)

- `a` and `button` take `"aria-current"?: "page" | "location" | "true"`; left out, it is absent, as `false` means in ARIA. Only the values a page names; `step`, `date` and `time` when one needs them.
- About 2 lines in src/view.ts; a type test and a drawn-attribute test; a line in the README beside the link's attributes.

## Done when

- A link with `"aria-current": "page"` is drawn with the attribute and loses it when the view leaves it out, tested.

## Cost

- src: +5 lines (src/view.ts): `type AriaCurrent = "page" | "location" | "true"` beside `AriaState`, with its comment and a blank line, and `"aria-current"?: AriaCurrent` on `a` and on `button`. Nothing in src/reconcile.ts: an attribute left out is already absent.
- tests/reconcile_test.ts: 1 test (drawn on a link and a button, removed when left out); the type check refuses `"false"` and `aria-current` on a `span`. A README line in Forms, beside the on/off attributes.
