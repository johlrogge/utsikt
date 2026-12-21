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
