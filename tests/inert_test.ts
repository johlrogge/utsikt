import assert from "node:assert/strict";
import { type Options, renderer } from "../src/reconcile.ts";
import { type View, viewsOf } from "../src/view.ts";
import { FakeDocument } from "./dom.ts";

type Action = { type: "closed"; which: string };
const h = viewsOf<Action>();

/** A page whose root sits between a nav and a status line, and an aside not named. */
function setup(options?: Options) {
  const doc = new FakeDocument();
  const [nav, status, aside] = ["nav", "status", "aside"].map((id) => {
    const el = doc.createElement("div");
    el.setAttribute("id", id);
    return el;
  });
  const root = doc.createElement("main");
  const render = renderer<Action>(root, doc, () => {}, options);
  const inert = () => [nav!, status!, aside!].map((el) => el.inert);
  return { doc, root, render, inert, nav: nav!, aside: aside! };
}

const overlay = (kind: "modal" | "menu" | "gesture", which: string) =>
  h("div", {
    key: which,
    overlay: { kind, close: { type: "closed", which } },
  }, h("button", { type: "button" }, which));

const page = (...open: View<Action>[]) => [h("p", {}, "Page"), ...open];

const outside = { outside: ["nav", "status"] };

Deno.test("a modal makes the named elements inert until it closes", () => {
  const { render, inert } = setup(outside);
  render(page());
  assert.deepEqual(inert(), [false, false, false]);
  render(page(overlay("modal", "confirm")));
  assert.deepEqual(inert(), [true, true, false]);
  render(page());
  assert.deepEqual(inert(), [false, false, false]);
});

Deno.test("the inert attribute is what the property reflects", () => {
  const { render, nav } = setup(outside);
  render(page(overlay("modal", "confirm")));
  assert.equal(nav.getAttribute("inert"), "");
  render(page());
  assert.equal(nav.getAttribute("inert"), null);
});

Deno.test("two modals: the named elements are inert until both close", () => {
  const { render, inert } = setup(outside);
  render(page(overlay("modal", "a")));
  render(page(overlay("modal", "a"), overlay("modal", "b")));
  assert.deepEqual(inert(), [true, true, false]);
  render(page(overlay("modal", "a")));
  assert.deepEqual(inert(), [true, true, false]);
  render(page());
  assert.deepEqual(inert(), [false, false, false]);
});

Deno.test("a menu or a gesture over a modal keeps them inert", () => {
  const { render, inert } = setup(outside);
  render(page(overlay("modal", "a"), overlay("menu", "m")));
  assert.deepEqual(inert(), [true, true, false]);
  render(page(overlay("menu", "m")));
  assert.deepEqual(inert(), [false, false, false]);
});

Deno.test("a menu or a gesture alone makes nothing inert", () => {
  const { render, inert } = setup(outside);
  render(page(overlay("menu", "m")));
  assert.deepEqual(inert(), [false, false, false]);
  render(page(overlay("gesture", "g")));
  assert.deepEqual(inert(), [false, false, false]);
});

Deno.test("a page without outside makes nothing inert", () => {
  const { render, inert } = setup();
  render(page(overlay("modal", "confirm")));
  assert.deepEqual(inert(), [false, false, false]);
});

Deno.test("an element not named, that a page made inert, is left alone", () => {
  const { render, aside } = setup(outside);
  aside.inert = true;
  render(page(overlay("modal", "confirm")));
  render(page());
  assert.equal(aside.inert, true);
});

Deno.test("a named element is cleared when the last modal closes", () => {
  const { render, nav } = setup(outside);
  nav.inert = true;
  render(page(overlay("modal", "confirm")));
  render(page());
  assert.equal(nav.inert, false);
});

Deno.test("a named id that is missing throws when a modal opens", () => {
  const { render, inert } = setup({ outside: ["nav", "gone"] });
  render(page());
  assert.throws(
    () => render(page(overlay("modal", "confirm"))),
    /outside: no element with id "gone"/,
  );
  // Nothing is half done: the nav that was found is not inert either.
  assert.deepEqual(inert(), [false, false, false]);
});

Deno.test("a missing id throws again on the next draw with the modal open", () => {
  const { doc, root, render, inert } = setup({ outside: ["nav", "gone"] });
  assert.throws(() => render(page(overlay("modal", "confirm"))));
  // The draw that threw still gave the modal the focus.
  assert.equal(doc.activeElement, root.all("button")[0]);
  const gone = doc.createElement("div");
  gone.setAttribute("id", "gone");
  render(page(overlay("modal", "confirm")));
  assert.deepEqual(inert(), [true, false, false]);
  assert.equal(gone.inert, true);
});

Deno.test("an element taken out of the document is not found", () => {
  const { doc, render } = setup({ outside: ["inner"] });
  const parent = doc.createElement("div");
  const inner = doc.createElement("div");
  inner.setAttribute("id", "inner");
  parent.insertBefore(inner, null);
  parent.removeChild(inner);
  assert.throws(() => render(page(overlay("modal", "confirm"))), /"inner"/);
});

Deno.test("the fake finds the first of two ids in document order", () => {
  const doc = new FakeDocument();
  const parent = doc.createElement("div");
  const [later, first] = [doc.createElement("p"), doc.createElement("p")];
  for (const el of [later, first]) {
    el.setAttribute("id", "twice");
    parent.insertBefore(el, parent.children[0] ?? null);
  }
  assert.equal(doc.getElementById("twice"), first);
  parent.removeChild(later);
  assert.equal(doc.getElementById("twice"), first);
  parent.removeChild(first);
  assert.equal(doc.getElementById("twice"), null);
});
