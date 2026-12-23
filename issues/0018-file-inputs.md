---
status: done
---

# File inputs: choose files, and clear the choice

MDMA's Add music page (modular-digital-music-array#269) uploads files, and Settings > Bandcamp (#268) a cookies file. Asked by MDMA (question 633), quoted as data:

> **File inputs:** `type="file"` with `accept` and `multiple`, no `value` (browsers throw on writing one), a `change` event whose action can carry the chosen `File`s, and a way to clear the choice after a save or upload.

> Smallest example: `h("input", { type: "file", name: "cookies", accept: ".txt", on: { change: (e) => ({ type: "chose", files: [...e.currentTarget.files] }) } })`.

## Done when

- A file input is typed apart from a text input: `accept` and `multiple`, never `value`, and a `change` event whose target has `files`.
- The page can clear the choice after a save, in a way that is state like the rest, tested on the fake DOM.

Design is open: whether a file input is its own tag type or a `type` union on `input`, and how clearing works (writing `value = ""`, which browsers allow, or a new node).
