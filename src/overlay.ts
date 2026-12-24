// Menus and dialogs, as state: the page's view marks an element as an overlay, and says
// which action closes it. The renderer keeps the open ones in a stack, in the order they
// were opened. Esc closes the top one, Tab stays inside a modal, a click outside a menu
// closes it, and the focus goes back to the element that opened it. A gesture, such as
// a drag, is on the stack only for its Esc: it leaves the focus and the clicks alone.

import type { Tagged } from "./view.js";

/** What an element is on top of the page, and the action that closes it. */
export interface Overlay<A extends Tagged> {
  readonly kind: Kind;
  readonly close: A;
}

/**
 * What each kind does beside giving its close on Esc: whether opening it creates its
 * node, moves the focus into it, keeps Tab inside and the page behind still, and
 * whether a click outside closes it. A gesture keeps its node, which holds the pointer.
 */
const kinds = {
  modal: { creates: true, focuses: true, traps: true, outside: false },
  menu: { creates: true, focuses: true, traps: false, outside: true },
  gesture: { creates: false, focuses: false, traps: false, outside: false },
} as const;

export type Kind = keyof typeof kinds;

export function traits(
  overlay: Overlay<Tagged> | undefined,
): (typeof kinds)[Kind] | undefined {
  return overlay && kinds[overlay.kind];
}

/** An open overlay: its node, and the node that had the focus when it opened. */
export interface Opened<N, M> {
  readonly mounted: M;
  readonly opener: N | null;
}

/** The stack split into the overlays still open and those that closed, both in order. */
export function closed<T>(
  stack: readonly T[],
  open: (entry: T) => boolean,
): { readonly kept: T[]; readonly dropped: T[] } {
  return {
    kept: stack.filter(open),
    dropped: stack.filter((entry) => !open(entry)),
  };
}

/** What a key does to the top overlay: close it, move the focus by one, or nothing. */
export type Keyed = { type: "close" } | { type: "tab"; by: 1 | -1 } | null;

export function keyed(
  event: { readonly key: string; readonly shiftKey: boolean },
  top: Overlay<Tagged> | undefined,
): Keyed {
  if (top === undefined) return null;
  if (event.key === "Escape") return { type: "close" };
  if (event.key === "Tab" && kinds[top.kind].traps) {
    return { type: "tab", by: event.shiftKey ? -1 : 1 };
  }
  return null;
}
