// Builds the site into site/dist, from the root of the repo: esbuild compiles each .ts
// file on its own, the page's static files are copied, and data.js gets the API, from
// `deno doc`, the source text of the examples, and README's small page.

import type { Entry, Module } from "./data.js";
import { owned, recipes } from "./page.js";

const dist = "site/dist";
/** Files in site/ that are not part of the page. */
const tools = new Set(["build.ts", "serve.ts", "data.ts"]);
export const statics = ["index.html", "site.css", "logo.png", "favicon.png"];
/** The files the page shows the source of. */
const shown = [
  "host.ts",
  "counter.ts",
  "lines.ts",
  "rows.ts",
  "broken.ts",
  "confirm.ts",
  "wave.ts",
];

/**
 * Splits what `deno doc` prints into entries, in the order of the source, and leaves out
 * the private ones.
 */
export function entries(text: string): Entry[] {
  const chunks = text.split(/^Defined in /m).slice(1).map((chunk) => {
    const [defined = "", ...lines] = chunk.split("\n");
    const at = Number(defined.match(/:(\d+):\d+$/)?.[1]);
    const body = lines.join("\n").trim().split("\n");
    const [signature = "", ...doc] = body;
    const rest = doc.map((line) => line.replace(/^ {2}/, ""));
    return { at, signature, doc: rest.join("\n").trim() };
  });
  return chunks
    .filter(({ signature }) => !signature.startsWith("private "))
    .toSorted((a, b) => a.at - b.at)
    .map(({ signature, doc }) => ({ signature, doc }));
}

/** The text under a heading, up to the next `## `; one that isn't there throws. */
export function under(markdown: string, heading: string): string {
  const after = `\n${markdown}`.split(`\n${heading}\n`)[1];
  if (after === undefined) throw new Error(`no heading ${heading}`);
  return after.split(/^## /m)[0]!;
}

/** The first `lang` block under the heading, so the page shows what README shows. */
export function fenced(
  markdown: string,
  heading: string,
  lang: string,
): string {
  const open =
    under(markdown, heading).split(new RegExp(`^\`\`\`${lang}\n`, "m"))[1];
  const block = open?.match(/^([^]*?)^```$/m)?.[1];
  if (block === undefined || block.trim() === "") {
    throw new Error(`no ${lang} block under ${heading}`);
  }
  return block;
}

/** The comment lines at the top of a file, as one paragraph. */
export function about(source: string): string {
  const lines = source.split("\n");
  const end = lines.findIndex((line) => !line.startsWith("//"));
  return lines.slice(0, end).map((line) => line.replace(/^\/\/ ?/, "")).join(
    " ",
  );
}

async function run(
  command: string,
  args: string[],
  env: Record<string, string> = {},
): Promise<string> {
  const out = await new Deno.Command(command, { args, env, stderr: "inherit" })
    .output();
  if (!out.success) throw new Error(`${command} ${args.join(" ")} failed`);
  return new TextDecoder().decode(out.stdout);
}

async function names(dir: string): Promise<string[]> {
  const found: string[] = [];
  for await (const entry of Deno.readDir(dir)) {
    if (entry.isFile && entry.name.endsWith(".ts")) found.push(entry.name);
  }
  return found.toSorted();
}

async function build(): Promise<void> {
  await Deno.remove(dist, { recursive: true }).catch((error) => {
    if (!(error instanceof Deno.errors.NotFound)) throw error;
  });
  await Deno.mkdir(dist);
  const src = await names("src");
  const page = (await names("site")).filter((name) => !tools.has(name));
  // Two runs, so that both land flat in dist, as they are served.
  const esbuild = ["--format=esm", "--log-level=warning", `--outdir=${dist}`];
  await run("esbuild", [...esbuild, ...src.map((name) => `src/${name}`)]);
  await run("esbuild", [...esbuild, ...page.map((name) => `site/${name}`)]);
  for (const name of statics) {
    await Deno.copyFile(`site/${name}`, `${dist}/${name}`);
  }

  const api: Module[] = [];
  for (const name of src) {
    const text = await run("deno", ["doc", `src/${name}`], { NO_COLOR: "1" });
    const source = await Deno.readTextFile(`src/${name}`);
    api.push({ name, about: about(source), entries: entries(text) });
  }
  const sources: Record<string, string> = {};
  for (const name of shown) {
    sources[name] = await Deno.readTextFile(`site/${name}`);
  }
  const readme = await Deno.readTextFile("README.md");
  // Every README section the page names is there, or the build stops.
  for (const name of [...owned.map(({ readme }) => readme), ...recipes]) {
    under(readme, `## ${name}`);
  }
  for (const lang of ["html", "ts"]) {
    sources[`small-page.${lang}`] = fenced(readme, "## A small page", lang);
  }
  await Deno.writeTextFile(
    `${dist}/data.js`,
    `export const api = ${JSON.stringify(api)};\n` +
      `export const sources = ${JSON.stringify(sources)};\n`,
  );
  console.log(`site: built in ${dist}`);
}

if (import.meta.main) await build();
