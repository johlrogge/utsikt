# Updating a project's copy of utsikt

For an agent in a project that has files marked "Copied from utsikt". Never edit a marked file. `<utsikt>` is a local clone of utsikt: the project's own `CLAUDE.md` or `README.md` should say where. If they don't, ask the project's operator. Run every command in the root of the project's repo.

## Which version

`git grep -n "^// Copied from utsikt "` finds the copies, with the version on line 1 of each:

```
web/src/app.ts:1:// Copied from utsikt v0.1.0. Change it there, not here.
```

`<dir>` is the part before `/src/`, here `web`. It is `.` when the path starts with `src/`. The newest version is what this prints: `git -C <utsikt> tag --sort=-v:refname | head -n 1`.

## Update

1. Read [the section of every release](#releases) after the project's version, up to the new one.
2. Start a branch from a clean tree: `git switch -c update-utsikt`.
3. Look for local edits, which the update would remove without a word: install the version the project already has, and read `git diff`. Only line 1 of a copy may differ. Then put the files back with `git restore web/src web/tests`. If there was an edit, stop, and [ask for the change](#ask-for-a-change) in utsikt first.
4. Install the new version, here v0.1.1 in `web`: `just --justfile <utsikt>/justfile install v0.1.1 web`. It ends with a line like `install: utsikt v0.1.1 is in /home/me/project/web`. Copies that the new version no longer has are removed.
5. Stage the install before you change anything else: `git add -A web/src web/tests`.
6. Make the code changes that the release sections ask for, and [check the project](#check).
7. When the checks pass, commit the install on its own: `git commit -m "chore: update utsikt to v0.1.1"`. Commit your code changes after it.

## When install refuses

It stops before it changes anything. Never get past a refusal by editing, adding or removing a mark. After the message, `just` adds a line that the recipe failed.

| Message | What to do |
| --- | --- |
| `cd: web: No such file or directory` | `<dir>` is wrong, or must be made first. |
| `install: not in a git work tree` | Run it in the project's repo, with a `<dir>` inside it. |
| `install: no tag v9.9.9` | Compare with `git -C <utsikt> tag`. If a release is missing there, ask the operator to update the clone. |
| `install: src is not a plain directory` | `<dir>/src` or `<dir>/tests` is a file or a link. Ask the operator; the files need real directories. |
| `install: src/view.ts exists and is not utsikt's` | An unmarked file has the name of one of utsikt's. If it is the project's own, rename it. If it is an old copy of utsikt, see [v0.1.0](#v010). |
| `install: src/view.ts has uncommitted changes` | See what they are with `git diff HEAD`. If they are an install that you have checked, commit it. If they are an edit, [ask for the change](#ask-for-a-change) in utsikt, and restore the file with the operator's OK. If the diff is empty, the copy was never committed: commit it first, with `git add -f` if git ignores it. |

## Check

Run the project's type check, tests and lint, and its build. Then open the page in a browser, type in a field, put the cursor in the middle of the text, and make the page redraw. The text, the cursor and the focus must still be there.

## Go back

- **Before the commit**, when the checks fail and you can't fix it: `git restore --source=HEAD --staged --worktree web/src web/tests`. It also undoes your own changes in those directories. Undo the ones you made elsewhere too.
- **After the commit:** `git revert <commit>` for each commit of the update, newest first, or install the older version in the same way. Then check again.

## Ask for a change

Changes are made in utsikt and come with a release. Ask the project's operator to pass on what is needed, which page needs it now, and the smallest example that shows it.

## Releases

### v0.1.1

- **Changed:** line 1 of each copy points to this file.
- **Breaks:** nothing.
- **In your code:** nothing to change. Before and after, in the copies:

```
// Copied from utsikt v0.1.0. Change it there, not here.
// Copied from utsikt v0.1.1. Change it there, not here. To update, read UPDATING.md there.
```

### v0.1.0

- **Changed:** the first release. The rest is for a project that has its own earlier copy, without marks.
- **Breaks:** install refuses while the old copies are there. Delete `app.ts`, `reconcile.ts` and `view.ts`, and the old in-memory DOM, before the first install. If they had changes of the project's own, ask for those first.
- **In your code:** import from where the new files are, `src/` and `tests/dom.ts`. Any `data-*` attribute with a text value works on every tag, so names no longer need to be added to `view.ts`, but a number must be made text:

```ts
h("li", { "data-row": 7 }, "Seven"); // before, if your copy allowed it
h("li", { "data-row": "7" }, "Seven"); // after
```
