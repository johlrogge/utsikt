import assert from "node:assert/strict";
import { type KeyPress, onKey } from "../src/keys.ts";
import { viewsOf } from "../src/view.ts";

type Action = { type: "send" } | { type: "cancel" } | { type: "newline" };

const press = (key: string, held: Partial<KeyPress> = {}): KeyPress => ({
  key,
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  shiftKey: false,
  ...held,
});

const keys = onKey<Action>({
  "Mod+Enter": { type: "send" },
  "Shift+Enter": { type: "newline" },
  Escape: { type: "cancel" },
});

Deno.test("Mod is Ctrl or Cmd", () => {
  assert.deepEqual(keys(press("Enter", { ctrlKey: true })), { type: "send" });
  assert.deepEqual(keys(press("Enter", { metaKey: true })), { type: "send" });
});

Deno.test("a shortcut needs its modifiers, and no others", () => {
  assert.equal(keys(press("Enter")), null);
  assert.equal(keys(press("Enter", { ctrlKey: true, shiftKey: true })), null);
  assert.equal(keys(press("Escape", { altKey: true })), null);
  assert.deepEqual(keys(press("Enter", { shiftKey: true })), {
    type: "newline",
  });
  assert.deepEqual(keys(press("Escape")), { type: "cancel" });
});

Deno.test("letters match in either case, other keys give null", () => {
  const save = onKey<Action>({ "Mod+s": { type: "send" } });
  assert.deepEqual(save(press("S", { metaKey: true })), { type: "send" });
  assert.equal(save(press("a", { metaKey: true })), null);
});

// Checked by `deno check`.
export function typed(): void {
  const h = viewsOf<Action>();
  h("textarea", { name: "x", value: "", on: { keydown: keys } });
  // @ts-expect-error modifiers come in the order Mod, Alt, Shift
  onKey<Action>({ "Shift+Mod+Enter": { type: "send" } });
  // @ts-expect-error Ctrl is written Mod
  onKey<Action>({ "Ctrl+Enter": { type: "send" } });
  // @ts-expect-error a letter is lower case
  onKey<Action>({ "Mod+S": { type: "send" } });
  // @ts-expect-error not one of the actions
  onKey<Action>({ Enter: { type: "other" } });
}
