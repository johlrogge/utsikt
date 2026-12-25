---
status: doing
---

# The swipe recipe's list handlers and its scroll lock

From MDMA #274 on v0.18.0 (Ludwig message 1028), quoted:

> the swipe recipe in README puts the list's press/end handlers on a ul, but utsikt's types give ul no events, so we put them on the div that holds the ul. Either the README or ul's event types may want a fix. Also, a gap we closed in our code: while no row has the touch, a move more down than across should make it a scroll for good, or a later sideways move lets a row take a touch that was a scroll (when the panel can't scroll, touch-action: pan-y doesn't cancel it). Maybe worth the recipe.

## Done when

- `ul` and `ol` give the pointer events, as `div` and `li` do, and the README's swipe recipe type-checks as written.
- The recipe's state marks a touch that moved more down than across, while no row had it, as a scroll for good: no row takes it afterwards. A test plays that case.
- With #41, a recipe like the old one can't compile again.

Decided: build with #41, release as v0.18.1 (operator, q1029).
