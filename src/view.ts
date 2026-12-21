// Views as data. A view is a tree of plain objects and strings; reconcile.ts turns it
// into nodes. An event names an action, or a pure function from the event to an action.

export interface Tagged {
  readonly type: string;
}

type Key = string | number;
type Value = string | number | boolean;

/** What an event does. A function that returns null ignores the event. */
export type Handler<A extends Tagged, Ev> = A | ((event: Ev) => A | null);

export interface Element<A extends Tagged> {
  readonly tag: Tag;
  readonly key: Key | undefined;
  readonly attrs: Readonly<Record<string, Value>>;
  readonly on: Readonly<Record<string, Handler<A, never>>>;
  readonly children: readonly View<A>[];
}

export type View<A extends Tagged> = Element<A> | string;

/** The tags in use, with the attributes and events each one takes. */
interface Tags {
  div: Plain;
  header: Plain;
  section: Plain;
  article: Plain;
  h1: Plain;
  h2: Plain;
  p: Plain;
  span: Plain;
  ul: Plain;
  li: Plain;
  /** The browser opens and closes it, and tells with `toggle`. */
  details: { attrs: { open: boolean }; events: "toggle" };
  summary: Plain;
  label: { attrs: { for: string }; events: never };
  a: { attrs: { href: string; target?: "_blank" }; events: never };
  img: {
    attrs: { src: string; alt: string; loading?: "lazy" };
    events: never;
  };
  input: {
    attrs: {
      name: string;
      value: string;
      /** The id of a datalist with suggestions. */
      list?: string;
      autocomplete?: "off";
      readonly?: boolean;
    };
    events: "input" | "keydown";
  };
  datalist: Plain;
  option: { attrs: { value: string }; events: never };
  textarea: {
    attrs: { name: string; value: string; rows?: number; readonly?: boolean };
    events: "input" | "keydown";
  };
  button: {
    attrs: { type: "button"; disabled?: boolean };
    events: "click";
  };
}

interface Plain {
  attrs: unknown;
  events: never;
}

interface CommonAttrs {
  /** Identity among siblings: the node follows its key when the order changes. */
  key?: Key;
  id?: string;
  class?: string;
  role?: "alert" | "status";
  "aria-labelledby"?: string;
  "aria-describedby"?: string;
  [data: `data-${string}`]: string;
}

export type Tag = keyof Tags;

export type EventOn<T extends Tag, E extends Tags[T]["events"]> =
  & HTMLElementEventMap[E]
  & { readonly currentTarget: HTMLElementTagNameMap[T] };

export type Attrs<T extends Tag, A extends Tagged> =
  & CommonAttrs
  & Tags[T]["attrs"]
  & { on?: { [E in Tags[T]["events"]]?: Handler<A, EventOn<T, E>> } };

type Child<A extends Tagged> = View<A> | readonly View<A>[] | null;

export type H<A extends Tagged> = <T extends Tag>(
  tag: T,
  attrs: Attrs<T, A>,
  ...children: Child<A>[]
) => Element<A>;

/** `h` for views whose events give actions of type `A`. */
export function viewsOf<A extends Tagged>(): H<A> {
  return (tag, { key, on, ...attrs }, ...children) => ({
    tag,
    key,
    attrs: attrs as Element<A>["attrs"],
    on: (on ?? {}) as Element<A>["on"],
    children: children.flat().filter((child) => child !== null),
  });
}
