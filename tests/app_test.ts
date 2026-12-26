import assert from "node:assert/strict";
import { type App, start } from "../src/app.ts";

type Action = { type: "add"; n: number };

const app: App<number, Action, string, string> = {
  init: { state: 0, effects: ["began"] },
  update: (state, { n }) => ({ state: state + n, effects: [`added ${n}`] }),
  view: (state) => `sum ${state}`,
};

Deno.test("effects run in order, and actions share one draw until it happens", () => {
  const scheduled: (() => void)[] = [];
  const drawn: string[] = [];
  const effects: string[] = [];
  const dispatch = start(app, {
    mount: () => (screen) => drawn.push(screen),
    run: (effect) => effects.push(effect),
    schedule: (draw) => scheduled.push(draw),
  });
  dispatch({ type: "add", n: 1 });
  dispatch({ type: "add", n: 2 });
  assert.equal(scheduled.length, 1);
  assert.deepEqual(drawn, []);
  scheduled.shift()!();
  dispatch({ type: "add", n: 4 });
  scheduled.shift()!();
  assert.deepEqual(drawn, ["sum 3", "sum 7"]);
  assert.deepEqual(effects, ["began", "added 1", "added 2", "added 4"]);
});

type Risky = { type: "add"; n: number } | {
  type: "fail";
  in: "update" | "view";
};

const risky: App<number, Risky, string, string> = {
  init: { state: 0, effects: [] },
  update: (state, action) => {
    if (action.type === "fail" && action.in === "update") {
      throw new Error("update");
    }
    if (action.type === "fail") return { state: -1, effects: [] };
    return { state: state + action.n, effects: [`added ${action.n}`] };
  },
  view: (state) => {
    if (state < 0) throw new Error("view");
    return `sum ${state}`;
  },
};

function startRisky() {
  const scheduled: (() => void)[] = [];
  const drawn: string[] = [];
  const effects: string[] = [];
  const reported: unknown[] = [];
  const dispatch = start(risky, {
    mount: () => (screen) => drawn.push(screen),
    run: (effect) => effects.push(effect),
    schedule: (draw) => scheduled.push(draw),
    report: (error) => reported.push((error as Error).message),
  });
  const flush = () => scheduled.splice(0).forEach((draw) => draw());
  return { dispatch, flush, drawn, effects, reported };
}

Deno.test("an update that throws keeps the state, runs no effects, and is reported", () => {
  const { dispatch, flush, drawn, effects, reported } = startRisky();
  flush();
  dispatch({ type: "add", n: 2 });
  dispatch({ type: "fail", in: "update" });
  dispatch({ type: "add", n: 3 });
  flush();
  assert.deepEqual(reported, ["update"]);
  assert.deepEqual(effects, ["added 2", "added 3"]);
  assert.deepEqual(drawn, ["sum 0", "sum 5"]);
});

Deno.test("a view that throws draws nothing, is reported, and the next change draws", () => {
  const { dispatch, flush, drawn, reported } = startRisky();
  flush();
  dispatch({ type: "fail", in: "view" });
  flush();
  assert.deepEqual(reported, ["view"]);
  assert.deepEqual(drawn, ["sum 0"]);
  dispatch({ type: "add", n: 4 });
  flush();
  assert.deepEqual(drawn, ["sum 0", "sum 3"]);
});

type Kept = { type: "add"; n: number } | { type: "keep"; effect: string };

const keeping: App<{ sum: number }, Kept, string, string> = {
  init: { state: { sum: 0 }, effects: [] },
  update: (state, action) =>
    action.type === "keep"
      ? { state, effects: [action.effect] }
      : { state: { sum: state.sum + action.n }, effects: [] },
  view: (state) => `sum ${state.sum}`,
};

function startKeeping() {
  const scheduled: (() => void)[] = [];
  const drawn: string[] = [];
  const effects: string[] = [];
  const dispatch = start(keeping, {
    mount: () => (screen) => drawn.push(screen),
    run: (effect) => effects.push(effect),
    schedule: (draw) => scheduled.push(draw),
  });
  const flush = () => scheduled.splice(0).forEach((draw) => draw());
  return { dispatch, flush, scheduled, drawn, effects };
}

Deno.test("an update that keeps the state schedules no draw, and its effects run", () => {
  const { dispatch, flush, scheduled, drawn, effects } = startKeeping();
  flush();
  assert.deepEqual(drawn, ["sum 0"]);
  dispatch({ type: "keep", effect: "a" });
  dispatch({ type: "keep", effect: "b" });
  assert.equal(scheduled.length, 0);
  flush();
  assert.deepEqual(drawn, ["sum 0"]);
  assert.deepEqual(effects, ["a", "b"]);
});

Deno.test("new states draw once per frame, however many actions", () => {
  const { dispatch, flush, scheduled, drawn } = startKeeping();
  flush();
  for (let n = 1; n <= 5; n++) dispatch({ type: "add", n });
  assert.equal(scheduled.length, 1);
  flush();
  assert.deepEqual(drawn, ["sum 0", "sum 15"]);
});

Deno.test("a kept state after a new one in a frame keeps the draw of the new one", () => {
  const { dispatch, flush, scheduled, drawn, effects } = startKeeping();
  flush();
  dispatch({ type: "add", n: 2 });
  dispatch({ type: "keep", effect: "a" });
  assert.equal(scheduled.length, 1);
  flush();
  assert.deepEqual(drawn, ["sum 0", "sum 2"]);
  assert.deepEqual(effects, ["a"]);
});

Deno.test("an effect that dispatches at once, at init and after a kept state, draws", () => {
  const scheduled: (() => void)[] = [];
  const drawn: string[] = [];
  // "keep" keeps the state and adds 1 from its effect; "add" adds 1.
  const dispatch = start<{ sum: number }, Kept, string, string>({
    ...keeping,
    init: { state: { sum: 0 }, effects: ["keep"] },
  }, {
    mount: () => (screen) => drawn.push(screen),
    run: (effect, dispatch) =>
      dispatch(
        effect === "keep"
          ? { type: "keep", effect: "add" }
          : { type: "add", n: 1 },
      ),
    schedule: (draw) => scheduled.push(draw),
  });
  assert.equal(scheduled.length, 1);
  scheduled.shift()!();
  assert.deepEqual(drawn, ["sum 1"]);
  dispatch({ type: "keep", effect: "add" });
  assert.equal(scheduled.length, 1);
  scheduled.shift()!();
  assert.deepEqual(drawn, ["sum 1", "sum 2"]);
});
