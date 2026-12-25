---
status: doing
---

# Big lists: skip a subtree whose template and data are unchanged

In place of #31, which the operator declined, he asked for a seam more in line with utsikt (question 782): MDMA gives a template, a function from data, and utsikt owns the DOM, as in Presemble's data → template → nodes model.

## Scoped (architect, 2026-12-23)

utsikt's view functions already are that model: `row(track): View<Action>` is a template, and an array composes like Presemble's `juxt`. What MDMA lacks is a migration step (rewriting its DOM-building rows as view functions, its own work, 0 lines here) and perhaps speed: each draw calls every row's view and reads every attribute back from the node. Presemble skips unchanged parts by pointer equality on its data (its ADRs 021 and 024).

The smallest seam: `lazy(tag, key, template, data)`. Its identity is `tag key`, like a plain element. When the template is the same function and the data is equal one level deep, the draw skips the subtree; otherwise it calls `template(data)` and patches as usual. An inline closure is new on every draw, so it never skips: safe, only slower. The template returns an element of that tag, a type error otherwise. About 15 lines in `view.ts`, 20 in `reconcile.ts`, tests in memory by counting template calls and writes.

Ruled out: a skipped row isn't written again, so a value that other code put on its nodes stays until its data changes. Rejected: a template that returns a DOM node for utsikt to place, which loses focus and overlays inside rows and lets actions bypass dispatch; it is #31 again.

## Done when

Decided by the operator (question 787): measure first, equality by reference, and the name `memo`. So:

- Waits until MDMA has written Up next as view functions and measured a draw at its real row count; built only if that is too slow.
- Then `memo(tag, key, template, data)` skips the subtree when `template` and `data` are the same references as at the last draw, and the README says that a page keeps its row objects stable between draws.

Decided by the operator (question 1060): build it now, with a bench (`just bench`) in memory, without waiting for MDMA's numbers.
