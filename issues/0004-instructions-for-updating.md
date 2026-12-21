---
status: done
---

# Instructions for updating a project's copy

A project's agent that finds a file marked "Copied from utsikt" knows nothing about utsikt. It should be able to update the copy by reading one file here, and every release should bring its own instructions.

## Done when

- `UPDATING.md` tells which version a project has, how to update, what each refusal means, how to check and how to go back, and has a section for every release.
- The first line of each copy points to it.
- `just release <version>` makes a release, and refuses one that has no section in `UPDATING.md`.
