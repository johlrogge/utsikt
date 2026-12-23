---
status: done
---

# A cover image with a placeholder: `style` or a class, `aria-hidden`, and `img` `error`

MDMA's Recordings rows (modular-digital-music-array#273, next) show a cover, or a generated placeholder when there is none or it fails to load. Asked by MDMA (question 764), quoted as data:

> For a cover image with a generated placeholder: `style` (only a background-image var? or a class-only alternative you prefer), `aria-hidden` on div, and an `error` event on `img` (a cover that fails to load is dropped so the placeholder shows).

## Done when

- `div` takes `"aria-hidden": "true"`.
- `img` gives `error`, so the state can drop a cover that fails.
- The placeholder's look reaches the page: either a typed custom property (such as `style` limited to `--name: value`) or classes only.

Design is open: whether utsikt takes a `style` at all, which goes against keeping the look in the page's CSS.

Decided by the operator (question 766): custom properties only. Done: `style?: { "--name": value }` on every element, written with `style.setProperty` so a value can't add properties of its own, and a name without `--` or a value the browser refuses throws; `"aria-hidden": "true"`; `img` gives `error`. `HostElement` has a `style`, and an element made by `h` a `style` field.
