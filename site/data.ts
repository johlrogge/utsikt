// The types of what the build writes into dist/data.js: the API, from the doc comments
// of utsikt's sources, and the source text of the examples. This file is a stub; the
// build writes the real one in its place.

/** One exported name of a module, as `deno doc` prints it. */
export interface Entry {
  readonly signature: string;
  /** The doc comment and the members, indented as `deno doc` does. */
  readonly doc: string;
}

export interface Module {
  /** The file name, such as `app.ts`. */
  readonly name: string;
  /** The comment at the top of the file. */
  readonly about: string;
  readonly entries: readonly Entry[];
}

export const api: readonly Module[] = [];

/** The text of each example file, by its name. */
export const sources: Readonly<Record<string, string>> = {};
