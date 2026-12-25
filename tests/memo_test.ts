import assert from "node:assert/strict";
import { renderer } from "../src/reconcile.ts";
import { type Element, memo, type View, viewsOf } from "../src/view.ts";
import { FakeDocument, type FakeElement } from "./dom.ts";

type Action =
  | { type: "liked"; id: number }
  | { type: "closed"; id: number }
  | { type: "sized"; id: number; height: number };
const h = viewsOf<Action>();

interface Track {
  readonly id: number;
  readonly title: string;
  readonly liked: boolean;
  /** The menu that is open in the row, or the focus it asks for. */
  readonly menu?: boolean;
  readonly modal?: boolean;
  readonly asked?: number;
}

function setup() {
  const doc = new FakeDocument();
  const root = doc.createElement("main");
  const actions: Action[] = [];
  const render = renderer<Action>(root, doc, (action) => actions.push(action));
  // The rows drawn, by id, since the counts were last read.
  let drawn: number[] = [];
  const row = (t: Track) => {
    drawn.push(t.id);
    return h(
      "li",
      {
        class: t.liked ? "liked" : "",
        ...(t.asked === undefined ? {} : { focus: { when: t.asked } }),
        tabindex: "-1",
        watch: {
          resized: ({ height }) => ({ type: "sized", id: t.id, height }),
        },
      },
      h("button", {
        type: "button",
        on: { click: { type: "liked", id: t.id } },
      }, t.title),
      t.menu
        ? h("div", {
          role: "menu",
          overlay: { kind: "menu", close: { type: "closed", id: t.id } },
        }, h("button", { type: "button" }, "Remove"))
        : null,
      t.modal
        ? h(
          "div",
          {
            role: "dialog",
            overlay: { kind: "modal", close: { type: "closed", id: t.id } },
          },
          h("button", { type: "button" }, "Cancel"),
          h("button", { type: "button" }, "OK"),
        )
        : null,
    );
  };
  const list = (tracks: readonly Track[], template = row): View<Action> =>
    h("ul", {}, tracks.map((t) => memo("li", t.id, template, t)));
  // What the last draw did: the rows it drew, and how often it touched an element.
  const counts = () => {
    const done = { drawn, touches: doc.touches };
    drawn = [];
    doc.touches = 0;
    return done;
  };
  const lis = () => root.all("li");
  return { doc, root, actions, render, row, list, counts, lis };
}

const tracks: readonly Track[] = [1, 2, 3].map((id) => ({
  id,
  title: `Track ${id}`,
  liked: false,
}));

Deno.test("a row with the same template and data is not drawn again", () => {
  const { render, list, counts, lis } = setup();
  render([list(tracks)]);
  assert.deepEqual(counts().drawn, [1, 2, 3]);
  const before = lis();
  render([list([...tracks])]);
  assert.deepEqual(counts(), { drawn: [], touches: 0 });
  assert.deepEqual(lis(), before);
});

Deno.test("a row with new data is drawn again, and only that row", () => {
  const { render, list, counts, lis } = setup();
  render([list(tracks)]);
  counts();
  const before = lis();
  render([list(tracks.map((t) => t.id === 2 ? { ...t, liked: true } : t))]);
  assert.deepEqual(counts().drawn, [2]);
  assert.deepEqual(lis(), before);
  assert.deepEqual(lis().map((li) => li.getAttribute("class")), [
    "",
    "liked",
    "",
  ]);
});

Deno.test("a new template draws every row again", () => {
  const { render, list, row, counts } = setup();
  render([list(tracks)]);
  counts();
  render([list(tracks, (t) => row(t))]);
  assert.deepEqual(counts().drawn, [1, 2, 3]);
  render([list(tracks, (t) => row(t))]);
  assert.deepEqual(counts().drawn, [1, 2, 3]);
});

Deno.test("reordered rows move without being drawn again", () => {
  const { render, list, counts, lis } = setup();
  render([list(tracks)]);
  counts();
  const [a, b, c] = lis();
  render([list(tracks.toReversed())]);
  assert.deepEqual(counts().drawn, []);
  assert.deepEqual(lis(), [c, b, a]);
});

Deno.test("a memo and a plain element with the same tag and key are the same node", () => {
  const { render, list, row, counts, lis } = setup();
  const plain = (ts: readonly Track[]) =>
    h("ul", {}, ts.map((t) => h("li", { key: t.id }, t.title)));
  render([plain(tracks)]);
  const before = lis();
  render([list(tracks)]);
  assert.deepEqual(counts().drawn, [1, 2, 3]);
  assert.deepEqual(lis(), before);
  assert.equal(lis()[0]!.all("button").length, 1);
  render([plain(tracks)]);
  assert.deepEqual(lis(), before);
  assert.equal(lis()[0]!.all("button").length, 0);
  // Drawn plain in between, the memo draws again with the same template and data.
  render([h("ul", {}, tracks.map((t) => memo("li", t.id, row, t)))]);
  assert.deepEqual(counts().drawn, [1, 2, 3]);
  assert.deepEqual(lis(), before);
});

Deno.test("a skipped row's events, watch, menu and focus keep working", () => {
  const { doc, actions, render, list, counts, lis } = setup();
  const open = tracks.map((t) => t.id === 2 ? { ...t, menu: true } : t);
  render([list(tracks)]);
  render([list(open)]);
  render([list([...open])]);
  assert.deepEqual(counts().drawn, [1, 2, 3, 2]);
  // Each row tells its size when first observed.
  doc.deliver();
  actions.length = 0;
  const row = lis()[1]!;
  // The menu, opened in the draw before, is still on the stack.
  assert.equal(doc.activeElement, row.all("button")[1]);
  doc.press("Escape");
  (row.children[0] as FakeElement).click();
  doc.resize(row, { width: 100, height: 40 });
  assert.deepEqual(actions, [
    { type: "closed", id: 2 },
    { type: "liked", id: 2 },
    // The view still has the menu, so a click outside it closes it again.
    { type: "closed", id: 2 },
    { type: "sized", id: 2, height: 40 },
  ]);
  // A skipped row's token asks for nothing again; a new one does.
  const shut = open.map((t) =>
    t.id === 2 ? { ...t, menu: false, asked: 0 } : t
  );
  render([list(shut)]);
  assert.equal(doc.activeElement, row);
  lis()[0]!.focus();
  render([list([...shut])]);
  assert.equal(doc.activeElement, lis()[0]);
  render([list(shut.map((t) => t.id === 2 ? { ...t, asked: 1 } : t))]);
  assert.equal(doc.activeElement, row);
});

Deno.test("a modal in a skipped row keeps Tab, the page behind it and its opener", () => {
  const { doc, root, actions, render, list, counts, lis } = setup();
  const button = (text: string) =>
    root.all("button").find((b) => b.text === text)!;
  render([list(tracks)]);
  const opener = lis()[0]!.all("button")[0]!;
  opener.focus();
  const open = tracks.map((t) => t.id === 2 ? { ...t, modal: true } : t);
  render([list(open)]);
  render([list([...open])]);
  assert.deepEqual(counts().drawn, [1, 2, 3, 2]);
  assert.equal(doc.activeElement, button("Cancel"));
  doc.press("Tab");
  assert.equal(doc.activeElement, button("OK"));
  doc.press("Tab");
  assert.equal(doc.activeElement, button("Cancel"));
  // The rows behind the modal give no actions.
  lis()[2]!.all("button")[0]!.click();
  assert.deepEqual(actions.filter((a) => a.type === "liked"), []);
  // Closed, the focus goes back to the opener, in a row that stays skipped.
  render([list(tracks)]);
  assert.deepEqual(counts().drawn, [2]);
  assert.equal(doc.activeElement, opener);
});

Deno.test("a removed row that was skipped is observed no more", () => {
  const { doc, actions, render, list, lis } = setup();
  render([list(tracks)]);
  render([list(tracks)]);
  doc.deliver();
  actions.length = 0;
  const gone = lis()[0]!;
  render([list(tracks.slice(1))]);
  doc.resize(gone, { width: 100, height: 40 });
  assert.deepEqual(actions, []);
});

Deno.test("a row whose draw threw halfway is drawn whole by its last memo", () => {
  const { render, lis } = setup();
  const t = tracks[0]!;
  const fails = (): Element<Action, "em"> => {
    throw new Error("not yet");
  };
  const a = (t: Track) => h("li", { class: "a" }, h("span", {}, `A ${t.id}`));
  // B writes its span, and then the memo inside it throws.
  const b = (t: Track) =>
    h(
      "li",
      { class: "b" },
      h("span", {}, `B ${t.id}`),
      memo("em", 1, fails, t),
    );
  const draw = (template: typeof a) =>
    render([h("ul", {}, memo("li", t.id, template, t))]);
  draw(a);
  assert.throws(() => draw(b), /not yet/);
  draw(a);
  const [li] = lis();
  assert.equal(li!.getAttribute("class"), "a");
  assert.equal(li!.text, "A 1");
  assert.equal(li!.children.length, 1);
});

Deno.test("a template must give an element of the memo's tag", () => {
  const { render } = setup();
  const t = tracks[0]!;
  const div = (t: Track) => h("div", {}, t.title);
  // @ts-expect-error: a div for an li
  const view = memo("li", t.id, div, t);
  assert.throws(() => render([view]), /memo: div for li/);
});
