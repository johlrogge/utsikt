---
status: done
roadmap: small
---

# The promo site: current, and with a look of its own

From the operator (message 1460): "make sure the promo site is up to date with new features. MDMA requested a lot of stuff. The promo site needs some design love as well. Now the CSS is pretty much standard."

## What is stale

The site last changed at v0.28 (canvas). Overlays and canvas have demos; the generated API lists everything. Missing from the text and demos, most needed first: long lists (`windowed`, `memo`, `watch.viewport`), keyboard as state (`focus: { when }`, `owns`), `watch` (resized, shown), and the frame queue with `start`'s `stop` (the "Getting started" host is stale: no `frames()`, `empty`, `stop`).

## Plan (the operator: yes, build it, question 1462)

Content:
- Header: logo, pitch, one line on what utsikt owns.
- "What utsikt owns, what the page owns": about 8 items, each linked to its demo or README section, in place of a demo per feature.
- The model: a paragraph on frames, a same-state action drawing nothing, and `stop`.
- Examples: keep counter, lines, confirm, wave; broken moves under the model. One new demo, "Ten thousand rows": `windowed` over rows made from their index, arrow keys moving `focus: { when }` with `owns: ["keydown"]`, so lists, focus and owns show at once; about 90 lines.
- Getting started: the real host from README's "A small page".
- Sources and API modules collapsed in `details`, opened from the page's state.
- Left out: drag, resizer and swipe demos (README recipes, linked), an attribute gallery, benchmark numbers, theme switches, any src change for the site's sake.

Design, CSS plus `class` attributes, no framework:
- The logo's colours: its night black, the mountain's cream, the water's sky blue, the sun's orange as the one accent (focus rings, links, the live label).
- A full-width night header band with the logo large beside the first live demo; light bands below in cream, the dark theme the same at night.
- Content up to about 72rem; on a wide screen each demo beside its code, stacked on a phone. Demo frames read as live; styled buttons and inputs with visible focus; a calmer code block.
- Type: the system stack, set larger and tighter for titles: no web font, so the page loads nothing from elsewhere.

## Done when

- Every section above is on the page, `just site` builds it, tests/site_test.ts serves it, and a picture of it at a phone and a wide width is shown to the operator before the merge.

## Cost

In site/, 713 lines net: page.ts +256 (the owns section and README's recipes, the frames paragraph, folds in the state, the header with the counter), rows.ts +108 (new), site.css +327 (palette, bands, layout, demos, folds), build.ts +22 (rows.ts, and README's small page, its HTML and its script, read at build time, so "Getting started" stays in step with it). tests/site_test.ts +108, among them one that every README section the page names is a heading in README.md; `just test` may read README.md for it. No change in src/.

The counter is the header's demo, beside the logo; the other examples keep their place, and "Break the view" moved under the model.
