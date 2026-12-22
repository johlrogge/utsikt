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
