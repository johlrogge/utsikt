---
status: done
---

# `role="list"` and `"listitem"`, and the `small` tag, for MDMA's Updates page

MDMA's Settings > Updates page (modular-digital-music-array#261) can't be written on v0.6.0. Asked by MDMA (question 580), quoted as data:

> 1. `role="list"` and `role="listitem"` (packages and plugins lists; role allows only alert/status/group).
> 2. the `small` tag (version under each package name, note under each plugin).
> 3. `tabindex` ("-1" on the role=status summary, which gets focus when the pressed button goes; we'll first test whether v0.5.0's focus-to-neighbour is enough).
> 4. `hidden` on a button (Update all, hidden when nothing has an update; we could leave it out of the view instead, so lowest priority).

## Done when

- `role` takes `"list"` and `"listitem"`, and `small` is a tag. MDMA's smallest example compiles: `h("div", { role: "list", "aria-label": "Packages" }, h("div", { role: "listitem" }, h("b", {}, "mdma-console"), h("small", {}, "0.67.1 → 0.68.0")))`.
- Type tests check both.

Left out until a page shows it needs them: `tabindex`, since focus to a neighbour may be enough, and `hidden`, since a view leaves out what it doesn't show.

Size: about 5 lines in `view.ts`, plus type tests.

Goes with v0.7.0.
