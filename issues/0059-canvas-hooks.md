---
status: doing
roadmap: console
---

# Canvas: an element the page draws itself

From MDMA (question 1422, ask 3, quoted): "Canvas hooks (mount, update, unmount, with per-node memory; ADR-068 §2 names it): for the waveform overview strip in the preview deck and the beat-grid editor's zoomed view. These gate MDMA's last slices; not urgent."

## Plan

To be designed with the architect first, against VISION.md and ADR-068 §2, then put to the operator. Questions for the design: how data reaches the canvas without the view leaving data (a draw function of the element's data, called when the data's reference changes, as `memo` decides); where per-node memory lives (the renderer, keyed by the element's identity); pointer input on it (the existing `on` and `claim`); and its size (`watch.resized`).
