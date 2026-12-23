---
status: open
---

# A `blur` or `focusout` event on inputs

MDMA's Bin page (modular-digital-music-array#273) closes its "Restore as…" field when it is left empty. Asked by MDMA (question 764), quoted as data:

> A `blur` (or `focusout`) event on inputs: leaving the field empty closes it.

## Done when

- Text inputs (and `textarea`) give `blur`, tested on the fake DOM.

Design is open: `blur` or `focusout` (which bubbles), and whether a field that a draw removes gives one.
