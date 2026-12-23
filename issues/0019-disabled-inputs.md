---
status: open
---

# `disabled` on text and file inputs, for MDMA's Add music page

MDMA's Settings > Add music page (modular-digital-music-array#269) disables its file input while a batch uploads, so files can't be picked again until it's done. Asked by MDMA (question 683), quoted as data:

> Smallest example: `h("input", { type: "file", name: "tracks", multiple: true, accept: "audio/*", disabled: uploading, on: { change: (e) => ({ type: "chose", files: [...e.currentTarget.files ?? []] }) } })`.

## Done when

- `TextInput` and `FileInput` take `disabled?: boolean`, and MDMA's example compiles, checked by a type test.

Size: 2 lines in `view.ts`, plus a type test.
