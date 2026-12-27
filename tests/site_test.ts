import assert from "node:assert/strict";
import { about, entries, fenced, statics } from "../site/build.ts";
import { handler } from "../site/serve.ts";
import { open, owned, recipes } from "../site/page.ts";
import { frames } from "../src/frame.ts";
import { FakeDocument, type FakeElement } from "./dom.ts";

function openPage() {
  const doc = new FakeDocument();
  const root = doc.createElement("main");
  const byId = (id: string) =>
    root.all("div").find((div) => div.getAttribute("id") === id)!;
  open({
    root,
    doc,
    frames: frames(doc.frame.bind(doc)),
    find: byId,
  });
  const flush = () => {
    while (doc.frames.length > 0) doc.tick();
  };
  flush();
  const button = (scope: FakeElement, text: string) =>
    scope.all("button").find((b) => b.text === text)!;
  const alerts = () =>
    root.all("p").filter((p) => p.getAttribute("role") === "alert");
  return { doc, root, flush, byId, button, alerts };
}

Deno.test("the contents link to every section, in order", () => {
  const { root } = openPage();
  const toc = root.all("ul").find((ul) => ul.getAttribute("class") === "toc")!;
  const links = toc.all("a").map((a) => a.getAttribute("href"));
  const ids = root.all("section").map((s) => `#${s.getAttribute("id")}`);
  assert.deepEqual(links, ids);
  assert.deepEqual(ids, [
    "#what",
    "#owns",
    "#model",
    "#examples",
    "#start",
    "#api",
  ]);
});

Deno.test("every link on the page goes to an element on it", () => {
  const { root } = openPage();
  const ids = new Set(
    ["section", "article"].flatMap((tag) =>
      root.all(tag).map((el) => `#${el.getAttribute("id")}`)
    ),
  );
  const links = root.all("a").map((a) => a.getAttribute("href")!);
  assert.deepEqual(links.filter((href) => !ids.has(href)), []);
});

Deno.test("a source opens and closes from the page's state", () => {
  const { root, flush } = openPage();
  const fold = () =>
    root.all("details").find((d) => d.all("summary")[0]!.text === "rows.ts")!;
  assert.equal(fold().getAttribute("open"), null);
  fold().fire("toggle", { currentTarget: { open: true } });
  flush();
  assert.equal(fold().getAttribute("open"), "open");
  fold().fire("toggle", { currentTarget: { open: false } });
  flush();
  assert.equal(fold().getAttribute("open"), null);
});

Deno.test("the counter counts, in its own element", () => {
  const { flush, byId, button } = openPage();
  const demo = byId("counter-demo");
  button(demo, "+1").fire("click");
  button(demo, "+1").fire("click");
  button(demo, "−1").fire("click");
  flush();
  assert.equal(demo.all("p")[0]!.text, "Count: 1");
  button(demo, "Reset").fire("click");
  flush();
  assert.equal(demo.all("p")[0]!.text, "Count: 0");
});

Deno.test("Mod+Enter adds a line, and a removed line's focus goes to the next", () => {
  const { doc, flush, byId } = openPage();
  const demo = byId("lines-demo");
  const [draft] = demo.all("textarea");
  draft!.type("  one more  ");
  flush();
  const enter = { key: "Enter", altKey: false, shiftKey: false };
  draft!.fire("keydown", { ...enter, ctrlKey: false, metaKey: false });
  flush();
  assert.equal(demo.all("li").length, 3);
  draft!.fire("keydown", { ...enter, ctrlKey: false, metaKey: true });
  flush();
  const texts = () => demo.all("span").map((s) => s.text);
  assert.equal(texts().at(-1), "one more");
  assert.equal(draft!.value, "");

  const removes = demo.all("button");
  removes[1]!.focus();
  removes[1]!.fire("click");
  flush();
  assert.equal(texts().length, 3);
  assert.equal(texts().includes("press Enter"), false);
  assert.equal(doc.activeElement, removes[2]);
});

Deno.test("ten thousand rows draw a few, and the keys move the current row", () => {
  const { doc, flush, byId } = openPage();
  const demo = byId("rows-demo");
  const rows = () =>
    demo.all("li").filter((li) => li.getAttribute("class") !== "gap");
  const current = () =>
    rows().filter((li) => li.getAttribute("class") === "current");
  assert.ok(rows().length < 20);
  rows()[0]!.focus();
  flush();
  assert.ok(doc.press("ArrowDown").defaultPrevented);
  flush();
  assert.deepEqual(current().map((li) => li.text), ["Row 2"]);
  assert.equal(doc.activeElement, current()[0]);
  assert.equal(doc.press("a").defaultPrevented, false);
  doc.press("End");
  flush();
  assert.equal(doc.activeElement?.text, "Row 10000");
  assert.equal(
    (doc.activeElement as FakeElement).getAttribute("aria-posinset"),
    "10000",
  );
  assert.ok(rows().length < 40);
  assert.equal(demo.all("p")[0]!.text, "Row 10000 of 10000 is current.");
  doc.press("ArrowDown");
  doc.press("Home");
  flush();
  assert.equal(doc.activeElement?.text, "Row 1");
});

Deno.test("a broken view is reported under the example, and the next good draw clears it", () => {
  const { flush, byId, button, alerts } = openPage();
  const demo = byId("broken-demo");
  const before = demo.text;
  button(demo, "Break").fire("click");
  flush();
  assert.deepEqual(alerts().map((p) => p.text), [
    "report got Error: there is no word 4",
  ]);
  assert.equal(demo.text, before);
  assert.equal(byId("broken-demo"), demo);
  button(demo, "Fix").fire("click");
  flush();
  assert.deepEqual(alerts(), []);
  assert.match(demo.text, /^Word 1 of 3: state/);
});

Deno.test("the dialog keeps Tab inside and gives the focus back; the menu closes outside", () => {
  const { doc, flush, byId, button } = openPage();
  const demo = byId("confirm-demo");
  const status = () => demo.all("p")[0]!;
  const open = (text: string) => {
    button(demo, text).focus();
    button(demo, text).click();
    flush();
  };
  open("Update all…");
  assert.equal(doc.activeElement, button(demo, "Cancel"));
  doc.press("Tab");
  assert.equal(doc.activeElement, button(demo, "Update all"));
  doc.press("Tab");
  assert.equal(doc.activeElement, button(demo, "Cancel"));
  button(demo, "More").click();
  doc.press("Escape");
  flush();
  assert.equal(demo.all("h2").length, 0);
  assert.equal(doc.activeElement, button(demo, "Update all…"));

  open("More");
  assert.equal(doc.activeElement, button(demo, "Rename"));
  status().click();
  flush();
  assert.equal(button(demo, "Rename"), undefined);
  assert.equal(doc.activeElement, button(demo, "More"));
  open("More");
  button(demo, "More").click();
  flush();
  assert.equal(button(demo, "Rename"), undefined);

  open("Update all…");
  button(demo, "Update all").click();
  flush();
  assert.equal(status().text, "Chose Update all.");
  assert.equal(doc.activeElement, button(demo, "Update all…"));
});

Deno.test("the canvas is painted at its size, and again for more cycles", () => {
  const { doc, flush, byId, button } = openPage();
  const demo = byId("wave-demo");
  const [canvas] = demo.all("canvas");
  doc.resize(canvas!, { width: 40, height: 20 });
  const strokes = () => canvas!.drawn.filter(([name]) => name === "stroke");
  assert.equal(canvas!.width, 40);
  assert.equal(strokes().length, 1);
  button(demo, "More").fire("click");
  flush();
  assert.equal(strokes().length, 2);
  assert.equal(canvas!.getAttribute("aria-label"), "A sine wave, 3 cycles");
});

Deno.test("the API leaves private entries out, in the order of the source", () => {
  const text = [
    "Defined in file:///x/src/a.ts:9:1",
    "",
    "function late(): void",
    "  Comes last.",
    "",
    "Defined in file:///x/src/a.ts:2:1",
    "",
    "interface Early",
    "",
    "  readonly n: number",
    "    The number.",
    "",
    "Defined in file:///x/src/a.ts:5:1",
    "",
    "private type Hidden = string",
    "",
  ].join("\n");
  assert.deepEqual(entries(text), [
    { signature: "interface Early", doc: "readonly n: number\n  The number." },
    { signature: "function late(): void", doc: "Comes last." },
  ]);
  assert.equal(about("// One\n// two.\n\nimport x;"), "One two.");
});

Deno.test("the page's small page is README's first ts block under its heading", () => {
  const readme = [
    "## Before",
    "```ts\nbefore();\n```",
    "## A small page",
    "```html\n<main></main>\n```",
    "```ts\nconst page = 1;\n```",
    "```ts\nlater();\n```",
    "",
  ].join("\n");
  assert.equal(fenced(readme, "## A small page", "ts"), "const page = 1;\n");
  assert.equal(
    fenced(readme, "## A small page", "html"),
    "<main></main>\n",
  );
});

Deno.test("README's small page fails on a missing heading, and on a missing block", () => {
  const before = (lines: string[]) => ["Intro.", ...lines, ""].join("\n");
  const missing = (markdown: string, message: string) =>
    assert.throws(
      () => fenced(markdown, "## A small page", "ts"),
      Error,
      message,
    );
  missing(before(["## Other", "```ts\nx\n```"]), "no heading");
  missing(
    before(["## A small page", "## Next", "```ts\nx\n```"]),
    "no ts block",
  );
  missing(before(["## A small page", "```ts\nunclosed();"]), "no ts block");
  missing(before(["## A small page", "```ts\n\n```"]), "no ts block");
});

Deno.test("every README section the page names is a heading in README", async () => {
  const readme = await Deno.readTextFile("README.md");
  const headings = new Set(
    readme.split("\n").filter((line) => line.startsWith("## ")),
  );
  const named = [
    ...owned.map(({ readme }) => readme),
    ...recipes,
  ];
  assert.deepEqual(named.filter((name) => !headings.has(`## ${name}`)), []);
});

Deno.test("the server serves every file the build copies, and its scripts", async () => {
  const serve = handler((name) =>
    Promise.resolve(new TextEncoder().encode(name))
  );
  for (const name of [...statics, "main.js", "lines.js", "rows.js", ""]) {
    const response = await serve(new Request(`http://127.0.0.1/${name}`));
    await response.body?.cancel();
    assert.equal(response.status, 200, `/${name}`);
  }
});

Deno.test("the server doesn't find a file of an unknown type, or one that isn't there", async () => {
  const serve = handler((name) =>
    name === "there.html"
      ? Promise.resolve(new Uint8Array())
      : Promise.reject(new Deno.errors.NotFound(name))
  );
  for (const name of ["notes.txt", "dir/page.html", "gone.css"]) {
    const response = await serve(new Request(`http://127.0.0.1/${name}`));
    await response.body?.cancel();
    assert.equal(response.status, 404, `/${name}`);
  }
});
