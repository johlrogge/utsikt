// How the site runs each example: as its own utsikt app, drawn in its own element. The
// examples have no effects, and share the page's frames. What one throws goes to `failed`, and each good draw to
// `drew`, so that the page can show what went wrong, outside the example.

import { type App, start } from "./app.js";
import type { Frames } from "./frame.js";
import { type HostDocument, type HostElement, renderer } from "./reconcile.js";
import type { Tagged, View } from "./view.js";

export interface Place {
  readonly root: HostElement;
  readonly doc: HostDocument;
  readonly frames: Frames;
  readonly failed: (error: unknown) => void;
  readonly drew: () => void;
}

export function mount<S, A extends Tagged>(
  app: App<S, A, never, View<A>[]>,
  place: Place,
): void {
  start(app, {
    mount: (dispatch) => {
      const draw = renderer(place.root, place.doc, dispatch, {
        frames: place.frames,
      });
      return (views) => {
        draw(views);
        place.drew();
      };
    },
    run: () => {},
    schedule: place.frames.draw,
    empty: [],
    report: place.failed,
  });
}
