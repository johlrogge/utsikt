---
status: doing
roadmap: console
---

# A select

From MDMA (question 1662, item 2, quoted): "A `select` tag (name?, disabled?, plus the common attributes), with `option` taking `selected` (a toggle), and a `change` event whose currentTarget.value is the choice. The renderer keeps the choice in step with `selected` after patching the options. Users: the waveform profile picker (9 profiles), and Recordings' Preset and Level." It blocks two of MDMA's slices (#262 S2).

## Plan (the operator: yes, all three, release v0.31.0, question 1664)

- `select` takes `name?`, `disabled?` and `change`; its children are `option`s. `option` takes `selected?: Toggle<"selected">`.
- The choice follows the state, as a text field's value does: after a draw patches a select's options, the renderer sets the chosen option from `selected` (the attribute only gives the browser's default). A `change` the state refuses, a handler that gives `null` or a state that keeps the old choice, is set back, through the same `acted` path that restores a refused text field.
- Tests: the drawn choice follows `selected` across draws, options added and removed included; a `change` gives the value; a refused change is set back. The fake DOM gets a select whose `value` follows its options.
- About 25 lines in src; a README paragraph in Forms.

## Done when

- A select's choice is the state's in every draw and after a refused change, tested.
