---
status: done
---

# Focus an element that a draw adds, and select its text

MDMA's Bin page (modular-digital-music-array#273) opens a "Restore as…" field when a restore meets a name that exists (409), and the field takes the focus with its text selected. Asked by MDMA (question 764), quoted as data:

> Focus a newly drawn element outside an overlay, optionally selecting its text: when a 409 opens the "Restore as…" field, it takes the focus with the text selected (the `focusAfter` of ADR-068 §2, earlier "not asked for").

## Done when

- A view can say that an element takes the focus when it is created, and that a text field's text is selected then, as data, tested on the fake DOM.
- A redraw that keeps the element doesn't take the focus back.

Design is open: an attribute such as `focus: "on-create" | "select-on-create"`, how it goes with an overlay's own first focus, and what `HostElement` needs (`select()`).

Done: `focus: "on-create" | "select-on-create"` on `input`, `textarea` and `button`, kept out of the attributes like `overlay`. It comes after an overlay's own first focus, so it wins; if a draw creates several, the last one has it. `HostElement` has an optional `select()`.
