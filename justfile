# List the recipes
default:
    @just --list

# Type check everything, tests included
check:
    deno check src tests

# Run the tests
test:
    deno test --quiet

# Formatting and lint
lint:
    deno fmt --check
    deno lint

# Format the code
fmt:
    deno fmt

# List local issues; `just issues --all` includes done ones
issues *args:
    @ludwig issues {{args}}

# Copy utsikt at a tag into a project's src and tests: `install v0.1.1 web`
[no-cd]
install version dir:
    #!/usr/bin/env bash
    set -euo pipefail
    shopt -s nullglob
    version={{quote(version)}}
    mark="// Copied from utsikt "
    die() { echo "install: $*" >&2; exit 1; }
    there() { [ -e "$1" ] || [ -L "$1" ]; }
    marked() { [[ -f "$1" && "$(head -n 1 -- "$1")" == "$mark"* ]]; }
    cd -- {{quote(dir)}}
    [ "$(git rev-parse --is-inside-work-tree)" = true ] || die "not in a git work tree"

    # The new files, from the tag, are made ready outside the project.
    new=$(mktemp -d)
    trap 'rm -rf -- "$new"' EXIT
    utsikt=(git -C {{quote(justfile_directory())}})
    "${utsikt[@]}" show-ref --verify --quiet "refs/tags/$version" || die "no tag $version"
    "${utsikt[@]}" archive "refs/tags/$version" ':(glob)src/*.ts' tests/dom.ts | tar -x -C "$new"
    sed -i "1i $mark$version. Change it there, not here. To update, read UPDATING.md there." "$new"/*/*.ts

    # Every check comes before the first change to the project.
    for d in src tests; do
      ! there "$d" || [[ -d "$d" && ! -L "$d" ]] || die "$d is not a plain directory"
    done
    for f in "$new"/*/*.ts; do
      f=${f#"$new"/}
      ! there "$f" || marked "$f" || die "$f exists and is not utsikt's"
    done
    old=()
    for f in src/*.ts tests/*.ts; do
      marked "$f" || continue
      git cat-file blob "HEAD:./$f" 2>/dev/null | cmp -s - "$f" || die "$f has uncommitted changes"
      old+=("$f")
    done

    rm -f -- "${old[@]}"
    cp -r -- "$new"/. .
    echo "install: utsikt $version is in $PWD"

# Merge develop into master and tag it: `release v0.1.1`. Never pushes
release version:
    #!/usr/bin/env bash
    set -euo pipefail
    version={{quote(version)}}
    die() { echo "release: $*" >&2; exit 1; }
    [[ "$version" =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ ]] || die "$version is not like v1.2.3"
    ! git show-ref --verify --quiet "refs/tags/$version" || die "tag $version already exists"
    [ "$(git branch --show-current)" = develop ] || die "not on develop"
    changes=$(git status --porcelain)
    [ -z "$changes" ] || die "there are uncommitted changes"
    grep -qxF "### $version" UPDATING.md || die "UPDATING.md has no heading '### $version'"
    master=$(git rev-parse --verify --quiet refs/heads/master) || die "no local branch master"
    develop=$(git rev-parse HEAD)
    just check && just test && just lint || die "the checks failed"

    # Until the tag is made, any exit puts master back.
    tmp=$(mktemp -d)
    undo() {
      git worktree remove --force "$tmp" 2>/dev/null || rm -rf -- "$tmp"
      git update-ref refs/heads/master "$master"
      echo "release: failed, master is unchanged" >&2
    }
    trap undo EXIT
    git worktree add --quiet "$tmp" master
    git -C "$tmp" merge --quiet --no-ff -m "chore: release $version" "$develop"
    git -C "$tmp" diff --quiet "$develop" HEAD || die "master has changes that develop lacks"
    git -C "$tmp" tag -a -m "utsikt $version" "$version"
    trap - EXIT
    git worktree remove --force "$tmp"
    echo "release: $version is $(git rev-parse "$version^{commit}")"
    echo "release: nothing is pushed; the operator pushes master, develop and $version"
