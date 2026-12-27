import assert from "node:assert/strict";
import { frames } from "../src/frame.ts";
import { FakeDocument } from "./dom.ts";

function setup() {
  const doc = new FakeDocument();
  const queue = frames(doc.frame.bind(doc));
  const ran: string[] = [];
  const log = (name: string) => () => void ran.push(name);
  return { doc, queue, ran, log };
}

Deno.test("next runs the callbacks in the next frame, in order, asked for once", () => {
  const { doc, queue, ran, log } = setup();
  queue.next(log("a"));
  queue.next(log("b"));
  queue.next(log("c"));
  assert.equal(doc.frames.length, 1);
  assert.deepEqual(ran, []);
  doc.tick();
  assert.deepEqual(ran, ["a", "b", "c"]);
  assert.deepEqual(doc.frames, []);
});

Deno.test("a draw outside a frame goes to the next frame, in turn", () => {
  const { doc, queue, ran, log } = setup();
  queue.draw(log("draw"));
  queue.next(log("a"));
  assert.equal(doc.frames.length, 1);
  assert.deepEqual(ran, []);
  doc.tick();
  assert.deepEqual(ran, ["draw", "a"]);
});

Deno.test("a draw in a frame runs at its end, after the frame's callbacks", () => {
  const { doc, queue, ran, log } = setup();
  queue.next(() => {
    ran.push("a");
    queue.draw(log("draw a"));
  });
  queue.next(() => {
    ran.push("b");
    queue.draw(() => {
      ran.push("draw b");
      queue.draw(log("draw in a draw"));
    });
  });
  doc.tick();
  assert.deepEqual(ran, ["a", "b", "draw a", "draw b"]);
  assert.equal(doc.frames.length, 1, "a draw queued by a draw is for the next");
  doc.tick();
  assert.deepEqual(ran, ["a", "b", "draw a", "draw b", "draw in a draw"]);
  assert.deepEqual(doc.frames, []);
});

Deno.test("a draw that dispatches a draw again gives one draw per frame", () => {
  const { doc, queue, ran } = setup();
  const draw = () => {
    ran.push("draw");
    queue.draw(draw);
  };
  queue.next(() => queue.draw(draw));
  for (let frame = 1; frame <= 3; frame++) {
    doc.tick();
    assert.equal(ran.length, frame);
    assert.equal(doc.frames.length, 1);
  }
});

Deno.test("a request that runs the frame at once runs the callback in it", () => {
  const queue = frames((frame) => frame());
  const ran: string[] = [];
  queue.next(() => ran.push("a"));
  queue.draw(() => ran.push("draw"));
  assert.deepEqual(ran, ["a", "draw"]);
});

Deno.test("next in a frame goes to the following frame, so nothing loops", () => {
  const { doc, queue, ran, log } = setup();
  const measure = () => {
    ran.push("measure");
    queue.draw(() => {
      ran.push("draw");
      queue.next(measure);
    });
  };
  queue.next(measure);
  queue.next(log("a"));
  doc.tick();
  assert.deepEqual(ran, ["measure", "a", "draw"]);
  assert.equal(doc.frames.length, 1);
  doc.tick();
  assert.deepEqual(ran, ["measure", "a", "draw", "measure", "draw"]);
});

Deno.test("a callback that throws stops none of the others, and the frame throws it", () => {
  const { doc, queue, ran, log } = setup();
  queue.next(() => {
    throw new Error("first");
  });
  queue.next(() => queue.draw(log("draw")));
  queue.next(log("b"));
  assert.throws(() => doc.tick(), /first/);
  assert.deepEqual(ran, ["b", "draw"]);
  queue.next(log("c"));
  doc.tick();
  assert.deepEqual(ran, ["b", "draw", "c"]);
});

Deno.test("after a waiting draw that throws, a callback's draw is at the end", () => {
  const { doc, queue, ran, log } = setup();
  queue.draw(() => {
    throw new Error("draw");
  });
  queue.next(() => queue.draw(log("draw b")));
  queue.next(log("c"));
  assert.throws(() => doc.tick(), /draw/);
  assert.deepEqual(ran, ["c", "draw b"]);
  assert.deepEqual(doc.frames, []);
});

Deno.test("a frame whose callbacks throw twice throws both", () => {
  const { doc, queue } = setup();
  for (const name of ["one", "two"]) {
    queue.next(() => {
      throw new Error(name);
    });
  }
  assert.throws(
    () => doc.tick(),
    (error) =>
      error instanceof AggregateError &&
      error.errors.map((e) => e.message).join() === "one,two",
  );
});

Deno.test("changed tells every listener at once, until it unsubscribes", () => {
  const { doc, queue, ran, log } = setup();
  const offA = queue.onChanged(log("a"));
  queue.onChanged(log("b"));
  queue.changed();
  assert.deepEqual(ran, ["a", "b"]);
  offA();
  queue.changed();
  assert.deepEqual(ran, ["a", "b", "b"]);
  assert.deepEqual(doc.frames, [], "changed asks for no frame itself");
});

Deno.test("the same listener subscribed twice is heard twice, until both unsubscribe", () => {
  const { queue, ran, log } = setup();
  const listener = log("a");
  const first = queue.onChanged(listener);
  const second = queue.onChanged(listener);
  queue.changed();
  assert.deepEqual(ran, ["a", "a"]);
  first();
  queue.changed();
  assert.deepEqual(ran, ["a", "a", "a"]);
  second();
  queue.changed();
  assert.deepEqual(ran, ["a", "a", "a"]);
});
