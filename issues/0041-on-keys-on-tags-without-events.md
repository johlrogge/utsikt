---
status: doing
---

# A tag with no events accepts any key in `on`

Found while building #35: for a tag whose `events` is `never`, such as `p`, `on` maps over no keys, and the type lets any key through, so `h("p", { on: { click: … } })` compiles and the listener is added, though the tag is meant to give no events.

## Done when

- `on` with a key on a tag that gives no events is a type error, checked by a type test, with no change for tags that do give events.

Size: a line or two in `view.ts`.
