---
status: doing
---

# Drag autoscroll on a page that scrolls

From MDMA (message 1208, quoted): "drag autoscroll only scrolls an element, so on a page where the document scrolls (MDMA's #/queue), dragging a row near the screen's top or bottom no longer scrolls. Could autoscroll scroll the window when the scrolling container is the document? Same users as #49." #49 is a windowed list in a page that scrolls.

## Plan (the operator: yes, build it, question 1210)

- `autoscroll: { edge, scrolled, scrolls?: "self" | "page" }`, `"self"` by default, as today. With `"page"`, the edges are the viewport's top and bottom (0 and `innerHeight`), and the page scrolls: the window's `scrollY`, set with `scrollTo`. `scrolled(by)` reports it the same way, so a windowed list with `watch.viewport` (#49) follows.
- One scroll step for both: `scrollBy` takes a scroller (where its edges are, how far it is scrolled, and how to scroll it), made from the element or from the viewport.
- Host: `HostViewport` gets `scrollY` and `scrollTo(x, y)`; the fake DOM's viewport already scrolls.
- About 15 lines in src, plus tests and a line in the README's drag section.

## Done when

- Dragging near the screen's edge on a page that scrolls scrolls the page and gives `scrolled`, tested in the fake DOM.
