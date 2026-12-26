// One queue for a page's frames, for its renderers and its app: measuring and autoscroll
// go in the next frame, and a draw at the end of the frame that runs, if one does, so
// that what a measure dispatches is drawn before the browser paints.

export interface Frames {
  /** Runs the callback in the next frame; one frame is asked for, however many. */
  next(callback: () => void): void;
  /** Runs the callback at the end of the frame that runs, or else in the next one. */
  draw(callback: () => void): void;
}

/** A queue whose frames `request` runs; without it, requestAnimationFrame. */
export function frames(
  request: (frame: () => void) => void = (frame) =>
    void requestAnimationFrame(frame),
): Frames {
  let queued: (() => void)[] = [];
  let running: (() => void)[] | null = null;
  const next = (callback: () => void) => {
    if (queued.length === 0) request(frame);
    queued.push(callback);
  };
  // What `next` queues in a frame is for the following one, so nothing loops in a
  // frame, and a draw comes after the frame's callbacks. One that throws stops none of
  // the others: the frame throws it after them.
  function frame(): void {
    running = queued;
    queued = [];
    const errors: unknown[] = [];
    for (const callback of running) {
      try {
        callback();
      } catch (error) {
        errors.push(error);
      }
    }
    running = null;
    if (errors.length === 1) throw errors[0];
    if (errors.length > 1) {
      throw new AggregateError(errors, "frame callbacks threw");
    }
  }
  return {
    next,
    draw: (callback) =>
      void (running ? running.push(callback) : next(callback)),
  };
}
