---
status: done
roadmap: console
---

# A select

From MDMA (question 1662, item 2, quoted): "A `select` tag (name?, disabled?, plus the common attributes), with `option` taking `selected` (a toggle), and a `change` event whose currentTarget.value is the choice. The renderer keeps the choice in step with `selected` after patching the options. Users: the waveform profile picker (9 profiles), and Recordings' Preset and Level." It blocks two of MDMA's slices (#262 S2).

## Plan (the operator: yes, all three, release v0.31.0, question 1664)

- `select` takes `name?`, `disabled?` and `change`; its children are `option`s. `option` takes `selected?: Toggle<"selected">`.
- The choice follows the state, as a text field's value does: after a draw patches a select's options, the renderer sets the chosen option from `selected` (the attribute only gives the browser's default). A `change` the state refuses, one whose update keeps the old choice, is set back, through the same `acted` path that restores a refused text field. A handler that gives `null` records nothing, as for a text field, and the next draw writes the state's choice.
- Tests: the drawn choice follows `selected` across draws, options added and removed included; a `change` gives the value; a refused change is set back. The fake DOM gets a select whose `value` follows its options.
- About 25 lines in src; a README paragraph in Forms.

## Done when

- A select's choice is the state's in every draw and after a refused change, tested.

## Cost

- src: +28 lines net (src/view.ts +10 −1, src/reconcile.ts +21 −2): the `select` tag and `option`'s `selected` toggle (off word `"unselected"`); one function `choice` that gives a select's drawn attributes a `value`: of its option children, the last marked `selected`, as a browser's reset takes, or else the first. As an attribute, the existing `acted` restore sets a refused choice back, in a row that `memo` skips too, with no branch of its own.
- A handler that gives `null` is ignored, as on a text field: the choice stays as the user left it until a draw writes the state's.
- tests/dom.ts: a select's `value` follows its options as in a browser: the chosen option while it is a child; a value no option has selects nothing; before a choice, or once the chosen option is removed, HTML's reset (the last option with `selected`, else the first not disabled). `choose(value)` does what a user does. tests/select_test.ts: 8 tests.
- README Forms: a paragraph and an example.
