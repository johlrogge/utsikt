---
status: done
---

# `disabled` on inputs, and words for every on-or-off attribute

MDMA's Settings > Add music page (modular-digital-music-array#269) disables its file input while a batch uploads, so files can't be picked again until it's done. Asked by MDMA (question 683), quoted as data:

> Smallest example: `h("input", { type: "file", name: "tracks", multiple: true, accept: "audio/*", disabled: uploading, on: { change: (e) => ({ type: "chose", files: [...e.currentTarget.files ?? []] }) } })`.

The operator decided (questions 684 and 701): an enum over a boolean, always, so every attribute that is on or off takes two words, now, as a breaking change.

## Done when

- `TextInput` and `FileInput` take `disabled`, and MDMA's example compiles with `disabled: "disabled"`, checked by a type test.
- `disabled`, `readonly`, `required`, `multiple` and `open` take their own name for on and a word for off, never a boolean, with one table of the words in `view.ts`.
- `aria-*` states and `spellcheck` keep HTML's own `"true"` and `"false"`.

Size: about 20 lines in `view.ts` and 10 in `reconcile.ts`, plus tests.
