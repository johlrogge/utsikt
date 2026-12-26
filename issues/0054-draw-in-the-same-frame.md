---
status: done
---

# An action from a frame drawn in that frame

From MDMA (question 1293, finding 2, quoted): "An action dispatched from the viewport/measure frame is drawn a frame later, because `schedule` is a rAF called inside a rAF: one frame of lag on every scroll. Could it draw in the same frame?"

## Plan (the operator: yes, build it, question 1294)

- One frame queue for the renderer and the app, in a new `src/frame.ts`: `frames(request = requestAnimationFrame)` gives `{ next(callback), draw(callback) }`. `next` runs a callback in the next frame (the renderer's measuring and autoscroll, as now). `draw` runs it at the end of the frame that is running, if one is, and otherwise in the next frame.
- So an action from a measure, an autoscroll step or any other frame callback is drawn before the browser paints. The next measure is still in the next frame, so nothing loops within a frame.
- The renderer takes the queue as an option (default one of its own), and the README's mount gives the app's `schedule` the same queue's `draw`. The fake DOM's `frame`/`tick` stays the test clock.
- A callback that throws stops none of the others in its frame, which throws it after them (an AggregateError for more than one), so no renderer loop is left waiting on a lost frame.
- The docs site shares one queue too: its `Where` and `Place` take `frames` in place of `schedule`.
- Only the draws that a frame's callbacks queue run at its end; a draw queued by a draw, or outside a frame, runs in the next frame in its turn, so a draw that dispatches again draws once per frame.
- 64 lines in src, 62 of them the new src/frame.ts with its comments (more than the 25 planned, for the errors, the draw-in-a-draw rule and the docs); tests in a new tests/frame_test.ts and in tests/viewport_test.ts (a scroll is drawn in the frame that measured it, one draw for many actions, autoscroll one step per frame). `schedule: requestAnimationFrame` still works, a frame later.

## Done when

- A scroll's viewport action is drawn in the frame that measured it, tested; an action from an event still waits for the next frame, and many actions in one frame give one draw.
