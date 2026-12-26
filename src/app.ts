// The app loop: actions go through a pure `update`, effects are data that `run` performs,
// and drawing is batched by `schedule`.

import type { Tagged } from "./view.js";

export interface Step<S, E> {
  readonly state: S;
  readonly effects: readonly E[];
}

export interface App<S, A extends Tagged, E, Screen> {
  readonly init: Step<S, E>;
  readonly update: (state: S, action: A) => Step<S, E>;
  readonly view: (state: S) => Screen;
}

export type Dispatch<A> = (action: A) => void;

export interface Host<A, E, Screen> {
  /** Gives the function that draws a screen. */
  readonly mount: (dispatch: Dispatch<A>) => (screen: Screen) => void;
  readonly run: (effect: E, dispatch: Dispatch<A>) => void;
  /** Calls `draw` later, once: the renderer's `frames.draw` draws in a frame's end. */
  readonly schedule: (draw: () => void) => void;
  /** Gets what `update`, `view` or a draw threw. Without it, `console.error` does. */
  readonly report?: (error: unknown) => void;
}

export function start<S, A extends Tagged, E, Screen>(
  app: App<S, A, E, Screen>,
  host: Host<A, E, Screen>,
): Dispatch<A> {
  let state = app.init.state;
  let scheduled = false;
  const report = host.report ?? console.error;
  const draw = host.mount(dispatch);
  enter(app.init, true);
  return dispatch;

  // An update or view that throws changes nothing: the state, and what is drawn, stay
  // the last good ones. The next action tries again. `update` is pure, so an action that
  // keeps the state, by reference, would draw the same screen, and schedules no draw.
  function dispatch(action: A): void {
    let step: Step<S, E>;
    try {
      step = app.update(state, action);
    } catch (error) {
      return report(error);
    }
    enter(step, step.state !== state);
  }

  function enter(step: Step<S, E>, changed: boolean): void {
    state = step.state;
    if (changed && !scheduled) {
      scheduled = true;
      host.schedule(() => {
        scheduled = false;
        try {
          draw(app.view(state));
        } catch (error) {
          report(error);
        }
      });
    }
    for (const effect of step.effects) host.run(effect, dispatch);
  }
}
