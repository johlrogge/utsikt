# utsikt kickoff

Read this, then `VISION.md` and `CLAUDE.md`, before doing anything else.

You are the coordinator of **utsikt**. It began as part of Ludwig's web page and is now a repo of its own, the first one Ludwig manages. You talk to the operator through Ludwig's page. Ludwig's own coordinator is another session; until sessions can talk to each other, the operator carries messages between you.

## Where it stands

- The repo is set up: devenv, recipes, agents and local issues. There is no code yet, so `just check`, `test` and `lint` fail until #1 (move the view layer here) is done.
- The code is in `../ludwig/components/page/web`: `src/view.ts`, `src/reconcile.ts`, `src/app.ts`, and in `tests/` `dom.ts`, `reconcile_test.ts` and `app_test.ts`. It imports nothing from Ludwig's page.
- If `VISION.md` is still marked as a draft, get it settled with the operator before building anything.

## First slices

1. #1 (move the view layer here): the code and its tests, unchanged in behaviour.
2. #2 (let a project take utsikt into use): with Ludwig's page as the first user.
3. After that, whatever MDMA's console needs first. Look at ADR-068 and ask the operator.

Ask only what blocks the next slice, propose the plan, and build on the operator's OK.
