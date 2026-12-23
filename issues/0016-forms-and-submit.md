---
status: done
---

# Forms: `form` with `submit`, and submit buttons

MDMA's Settings > Bandcamp (modular-digital-music-array#268) and Add music (#269) pages save with Enter, and want the browser's own `required` and `pattern` checks before a save. Asked by MDMA (question 633), quoted as data:

> **Forms:** a `form` tag with a `submit` event whose default (page load) utsikt prevents, and `button type="submit"`. Gives Enter-to-save and the browser's own `required`/`pattern` check before submit.

## Done when

- `form` is a tag with a `submit` event, and utsikt always prevents its default, so a submit never loads a page.
- `button` takes `type: "submit"` as well as `"button"`.
- Tests on the fake DOM: a submit dispatches the action and its default is prevented.

Design is open: where the prevent lives (the reconciler's listener, or the event type), and whether other events need it later.
