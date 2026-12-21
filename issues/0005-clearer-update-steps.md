---
status: open
---

# Clearer steps in UPDATING.md

An agent that knew nothing about utsikt updated a project to v0.1.1 with `UPDATING.md` alone, and all checks passed. Ludwig's coordinator reported where it had to guess (message 73, retold here).

## Done when

- Step 2 says what to do when you are on a feature branch already, or the project names its branches in its own way.
- The commands use `<dir>/src <dir>/tests`, not `web/src web/tests`.
- Step 3 says that line 1 may differ without any local edit, when the recipe is newer than the copies.
- "Check" says that the redraw must come from outside the field, since typing redraws too, and how an agent without a screen can check it, for example with headless chromium.
- "Ask for a change" lets a project use its own way to reach utsikt, when its `CLAUDE.md` names one. utsikt names no project's tools.

Goes with the next release.
