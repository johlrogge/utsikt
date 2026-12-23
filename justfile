# List the recipes
default:
    @just --list

# Type check everything, tests and site included
check:
    deno check src tests site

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

# Build the site into site/dist
site:
    deno run --allow-read=. --allow-write=site/dist --allow-run=esbuild,deno site/build.ts

# Build the site and serve it on 127.0.0.1:5850, or `site-serve --port N`
site-serve *args: site
    deno run --allow-read=site/dist --allow-net=127.0.0.1 site/serve.ts {{args}}

# List local issues; `just issues --all` includes done ones
issues *args:
    @ludwig issues {{args}}

# Copy utsikt at a tag into a project: `install v0.2.0 web`, or `… web static/ui tests/ui`
[no-cd]
install version dir src="src" tests="tests":
    #!/usr/bin/env bash
    set -euo pipefail
    shopt -s nullglob globstar
    version={{quote(version)}} src={{quote(src)}} tests={{quote(tests)}}
    mark="// Copied from utsikt "
    die() { echo "install: $*" >&2; exit 1; }
    there() { [ -e "$1" ] || [ -L "$1" ]; }
    marked() { [[ -f "$1" && "$(head -n 1 -- "$1")" == "$mark"* ]]; }
    for d in "$src" "$tests"; do
      [[ "/$d/" != */[./]* && "$d" != *[^[:alnum:]\ ._/-]* ]] || die "'$d' is not a plain relative path"
    done
    cd -- {{quote(dir)}}
    [ "$(git rev-parse --is-inside-work-tree)" = true ] || die "not in a git work tree"

    # The new files, from the tag, are made ready outside the project.
    new=$(mktemp -d)
    trap 'rm -rf -- "$new"' EXIT
    utsikt=(git -C {{quote(justfile_directory())}})
    "${utsikt[@]}" show-ref --verify --quiet "refs/tags/$version" || die "no tag $version"
    take() { mkdir -p -- "$new/$2"; "${utsikt[@]}" archive "refs/tags/$version" "$1" | tar -x --strip-components=1 -C "$new/$2"; }
    take ':(glob)src/*.ts' "$src"
    take tests/dom.ts "$tests"
    from=$(realpath -sm --relative-to="$tests" -- "$src")
    [[ "$from" == .* ]] || from="./$from"
    sed -i "s|\"\.\./src/|\"$from/|" "$new/$tests/dom.ts"
    sed -i "1i $mark$version. Change it there, not here. To update, read UPDATING.md there." "$new"/**/*.ts

    # Every check comes before the first change to the project.
    for d in "$src" "$tests"; do
      while [ "$d" != . ]; do
        ! there "$d" || [[ -d "$d" && ! -L "$d" ]] || die "$d is not a plain directory"
        d=$(dirname -- "$d")
      done
    done
    for f in "$new"/**/*.ts; do
      f=${f#"$new"/}
      ! there "$f" || marked "$f" || die "$f exists and is not utsikt's"
    done
    old=()
    for f in "$src"/*.ts "$tests"/*.ts; do
      marked "$f" || continue
      git cat-file blob "HEAD:./$f" 2>/dev/null | cmp -s -- - "$f" || die "$f has uncommitted changes"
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

    # The checks ran on develop, so the release must have exactly its files.
    tree=$(git merge-tree --write-tree "$master" "$develop") || die "master and develop conflict"
    [ "$tree" = "$(git rev-parse "$develop^{tree}")" ] || die "master has changes that develop lacks"
    commit=$(git commit-tree "$tree" -p "$master" -p "$develop" -m "chore: release $version")
    git branch --quiet -f master "$commit"
    git tag -a -m "utsikt $version" "$version" "$commit" || {
      git branch --quiet -f master "$master"
      die "no tag was made, and master is put back"
    }
    echo "release: $version is $(git rev-parse "$version^{commit}")"
    echo "release: nothing is pushed; the operator pushes master, develop and $version"
