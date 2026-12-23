---
status: done
---

# `dl`, `dt` and `dd`, for MDMA's About page

MDMA's Settings > About page (modular-digital-music-array#263) shows its node and versions in a description list. Asked by MDMA (question 605), quoted as data:

> Smallest example: `h("dl", { class: "kv" }, h("dt", {}, "Node"), h("dd", {}, "mdma-stage2"))`.

## Done when

- `dl`, `dt` and `dd` are tags, and MDMA's example compiles, checked by a type test.

Size: 3 lines in `view.ts`, plus a type test.

Goes with v0.8.0.
