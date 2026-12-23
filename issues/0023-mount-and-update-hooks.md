---
status: done
---

# Mount and update hooks, to place a menu

For MDMA's S2, later: menus placed next to what opened them. Asked by MDMA (question 749), quoted as data:

> Later, for S2: mount/update hooks (we'd place menus with them), and a modal that makes named elements outside the root inert with one owner.

## Done when

To be scoped against `VISION.md` first: views are data, and a hook is code that runs on a node. A smaller answer may do, such as CSS anchor positioning or an overlay that knows its opener.

## Scoped (architect, 2026-12-23)

No hooks: a hook is code on a node, against "views are data", and the escape hatch every page would reach for. The need is placement, which CSS anchor positioning gives without code: the state knows which opener a menu belongs to, the view gives it a class, and the page's CSS anchors the menu to it. A README recipe of about 15 lines, 0 in `src`.

```css
.opening { anchor-name: --menu; }
.menu { position: fixed; position-anchor: --menu; position-area: block-end span-inline-end; position-try-fallbacks: flip-block; }
```

Ruled out: placement measured in JavaScript, browsers without anchor positioning, and menus at the pointer (that would need a `style` or position attribute, a question of its own).

Open for the operator: do MDMA's browsers all have anchor positioning, and does S2 need menus at the pointer?

MDMA's answers (question 753), quoted as data:

> 1) Not by our stated minimum. ADR-068 sets it by Map.groupBy: Safari 17.4, Chrome 117, Firefox 119. CSS anchor positioning came in Chrome 125 and Safari 26 [...] So anchor positioning would raise our minimum; that's Joakim's call, and I'll put it to him. Until then MDMA's #272 measures after the draw in the shim (no utsikt change), so #23 isn't blocking us.
> 2) No. Every menu in the console is anchored to an element [...]

So no menus at the pointer. Waits on the operator's call on MDMA's browser minimum; not blocking.

MDMA (message 755): the operator raised MDMA's browser minimum to CSS anchor positioning (Chrome 125, Safari 26, Firefox 147), so its menus are placed by CSS. Done: no hooks, and "Placing a menu" in `README.md`.
