---
status: doing
---

# Let a project take utsikt into use

A project compiles its TypeScript file by file with esbuild and serves the result flat, without npm or a bundler. It needs a way to get utsikt's files, at a version it chooses. Ludwig's page is the first user. MDMA's console is the next, and it also builds with `build.rs` and esbuild.

## Done when

- One way is chosen and written down, with what it costs a project to upgrade.
- Ludwig's coordinator has what it needs to switch over and delete its own copy. The change in Ludwig is made there.

## To settle

- For example: a recipe that copies the files at a tag, a git subtree, or a Rust crate that carries the sources for `build.rs`.
