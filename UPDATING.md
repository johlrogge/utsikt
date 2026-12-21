# Updating a project's copy of utsikt

For an agent in a project that has files marked "Copied from utsikt". Never edit a marked file. `<utsikt>` is a local clone of utsikt: the project's own `CLAUDE.md` or `README.md` should give the install command, with its path. If they don't, ask the project's operator. Run every command in the root of the project's repo.

## Which version

`git grep -n "^// Copied from utsikt "` finds the copies, with the version on line 1 of each:

```
web/src/app.ts:1:// Copied from utsikt v0.1.0. Change it there, not here.
```

`<dir>` is the part before `/src/`, here `web`. It is `.` when the path starts with `src/`. If the project's docs give an install command with other directories, use those: add them to every install below, and read `<dir>/src` and `<dir>/tests` as the directories that the copies are in.

The newest version is what this prints: `git -C <utsikt> tag --sort=-v:refname | head -n 1`.

## Update

1. Read [the section of every release](#releases) after the project's version, up to the new one.
2. Start a branch from a clean tree: `git switch -c update-utsikt`. If the project names its branches in its own way, do that instead. If you are on a feature branch for this work already, stay on it, but the tree must be clean.
3. Look for local edits, which the update would remove without a word: install the version the project already has, and read `git diff`. Only line 1 of a copy may differ. It does that without any local edit when the recipe is newer than the copies, since the recipe writes that line. Then put the files back with `git restore <dir>/src <dir>/tests`. If there was an edit, stop, and [ask for the change](#ask-for-a-change) in utsikt first.
4. Install the new version, here v0.2.0 in `web`: `just --justfile <utsikt>/justfile install v0.2.0 web`. It ends with a line like `install: utsikt v0.2.0 is in /home/me/project/web`. Copies that the new version no longer has are removed.
5. Stage the install before you change anything else: `git add -A <dir>/src <dir>/tests`.
6. Make the code changes that the release sections ask for, and [check the project](#check).
7. When the checks pass, commit the install on its own: `git commit -m "chore: update utsikt to v0.2.0"`. Commit your code changes after it.

## When install refuses

It stops before it changes anything. Never get past a refusal by editing, adding or removing a mark. After the message, `just` adds a line that the recipe failed.

| Message | What to do |
| --- | --- |
| `cd: web: No such file or directory` | `<dir>` is wrong, or must be made first. |
| `install: not in a git work tree` | Run it in the project's repo, with a `<dir>` inside it. |
| `install: no tag v9.9.9` | Compare with `git -C <utsikt> tag`. If a release is missing there, ask the operator to update the clone. |
| `install: '../ui' is not a plain relative path` | The two directories are relative to `<dir>` and inside it: no leading or trailing `/`, no part that starts with a dot, and only letters, digits, spaces and `._-` in the names. |
| `install: src is not a plain directory` | It, one of the two directories or one on the way there from `<dir>`, is a file or a link. Ask the operator; the files need real directories. |
| `install: src/view.ts exists and is not utsikt's` | An unmarked file has the name of one of utsikt's. If it is the project's own, rename it. If it is an old copy of utsikt, see [v0.1.0](#v010). |
| `install: src/view.ts has uncommitted changes` | See what they are with `git diff HEAD`. If they are an install that you have checked, commit it. If they are an edit, [ask for the change](#ask-for-a-change) in utsikt, and restore the file with the operator's OK. If the diff is empty, the copy was never committed: commit it first, with `git add -f` if git ignores it. |

## Check

Run the project's type check, tests and lint, and its build. Then open the page in a browser, type in a field, put the cursor in the middle of the text, and make the page redraw from outside the field, for example with news from the server. Typing redraws too, but that doesn't count. The text, the cursor and the focus must still be there.

Without a screen, headless chromium can check it. Save this as `check.html`, served from the same origin as the page, and don't commit it. Change `index.html`, `input` and `button` to the page, a field on it, and something whose click redraws the page but leaves the field alone. A click from a script doesn't move the focus.

```html
<!DOCTYPE html>
<iframe src="index.html"></iframe>
<script type="module">
  const wait = () => new Promise((done) => setTimeout(done, 500));
  const frame = document.querySelector("iframe");
  const find = (selector) => frame.contentDocument.querySelector(selector);
  while (!find("input")) await wait();
  const field = find("input");
  field.focus();
  frame.contentDocument.execCommand("insertText", false, "abcd");
  field.setSelectionRange(2, 2);
  await wait();
  const before = find("body").innerHTML;
  find("button").click(); // the redraw, from outside the field
  await wait();
  console.log("result", JSON.stringify({
    redrawn: find("body").innerHTML !== before,
    focused: frame.contentDocument.activeElement === field,
    text: field.value,
    cursor: field.selectionStart,
  }));
</script>
```

Then run this, with the address that the project serves it at. `timeout` stops the browser:

```sh
profile=$(mktemp -d)
timeout 15 chromium --headless --user-data-dir="$profile" --enable-logging=stderr http://127.0.0.1:8000/check.html 2>&1 | grep CONSOLE
rm -rf "$profile"
```

It must print `result {"redrawn":true,"focused":true,"text":"abcd","cursor":2}`, for a field that was empty. Anything else, or no result, is a failed check.

## Go back

- **Before the commit**, when the checks fail and you can't fix it: `git restore --source=HEAD --staged --worktree <dir>/src <dir>/tests`. It also undoes your own changes in those directories. Undo the ones you made elsewhere too.
- **After the commit:** `git revert <commit>` for each commit of the update, newest first, or install the older version in the same way. Then check again.

## Ask for a change

Changes are made in utsikt and come with a release. If the project's `CLAUDE.md` names a way to reach utsikt, use it. Otherwise ask the project's operator. Pass on what is needed, which page needs it now, and the smallest example that shows it.

## Releases

### v0.2.0

- **Changed:** the tags `b`, `svg` and `use`. The attributes `aria-label` and `aria-busy` on every tag, `aria-pressed` on `button`, and `role="group"`. The recipe can install into [other directories](README.md#use-it-in-a-project) than `src` and `tests`.
- **Breaks:** only a project with its own `HostDocument` or `HostElement`, such as an in-memory DOM of its own. `createElementNS` replaces `createElement`, and elements have `namespaceURI`. `tests/dom.ts` has both.
- **In your code:** nothing to change, unless you have your own host types:

```ts
createElement(tag: string) { return new MyElement(tag); } // before
createElementNS(namespace: string | null, tag: string) { // after
  return new MyElement(tag, namespace); // which keeps it as namespaceURI
}
```

A button with an icon, that is pressed or not. The aria states are text, `"true"` or `"false"`. The page's HTML has the icon as a `<symbol id="star">`, and its CSS gives the `svg` a size:

```ts
h("button", {
  type: "button",
  "aria-label": "Favourite",
  "aria-pressed": `${favourite}`,
  on: { click: { type: "favourite" } },
}, h("svg", { class: "icon" }, h("use", { href: "#star" })));
```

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
