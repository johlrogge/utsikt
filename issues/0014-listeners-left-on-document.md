---
status: done
---

# A renderer leaves its listeners on the document

Since v0.7.0, each `renderer` adds its overlay listeners to `document` (keydown, and click twice) and nothing removes them. A page that mounts a new renderer on every visit leaves the listeners behind, and with them the old page's tree. Reported by MDMA (question 594), quoted as data:

> Our Settings pages mount a new renderer on every visit, so each visit leaves listeners and the old page tree behind. Harmless so far, but it grows. Could there be a way to unmount (e.g. `start` or `renderer` returning a stop that removes them)?

First users: MDMA's Speakers and Updates pages (modular-digital-music-array#261).

## Done when

- A renderer with no overlay open has no listener on the document, so a page that is dropped leaves nothing behind.
- A page can also stop a renderer, so one dropped with an overlay open leaves nothing either.
- Tests in memory: count the document's listeners before, during and after.

Built without a stop API: drawing the page empty closes its overlays, and with them the listeners. Goes with v0.7.1.
