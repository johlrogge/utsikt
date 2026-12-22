---
status: done
---

# Focus goes to a neighbour, not the body, when its element is removed

Keeping focus the same on every page is part of VISION, and only the reconciler can see the focused node leave. When `patchChildren` removes the subtree that holds the focus, the browser puts the focus on `<body>`, and a keyboard user starts again from the top. The page can't fix this itself, because it never learns that the node is gone.

On Ludwig's page, answering an item drops its `article`, together with the field or button that had the focus. This is read from the code. Nobody has reported it yet, so confirm that the operator has felt it before building.

## Done when

- Removing the subtree that holds the focus moves the focus to one fixed, documented neighbour. For example: the first element that can take focus in the next sibling, else the one before, else the parent. The architect picks the rule.
- `HostElement` has `focus()`, and `tests/dom.ts` models it. There are tests for removing in the middle, at the end, and the last child.
- The existing tests that keep the focus while siblings move still pass.
- On Ludwig's page, answering an item leaves the focus on the next waiting item.

Size: about 30–45 lines in `src`, plus about 40 lines of tests. Adding `focus()` changes the host API, so it goes in a release.

The operator has felt the focus jump (question 233 on Ludwig's page). Built with the rule: after the removed element, then before it, then the same one level up. Goes with v0.5.0.
