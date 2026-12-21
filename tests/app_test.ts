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
