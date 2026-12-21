---
status: done
---

# An option with an empty value gets its text as value on the first draw

Found by reading, in the code that came from Ludwig, and confirmed in Chromium: the value was "None" after the first draw and "" after the second.

`writeAttr` in `src/reconcile.ts` skips writing `value` when the node already has it. A new `option` without text reads `""`, so for `h("option", { value: "" }, "None")` nothing is written. The text is added after that, and without a `value` attribute the browser gives the text, "None", as the value. The next draw corrects it.

## Done when

- The bug is confirmed in a browser, or this is closed as wrong.
- An `option` has the value from its view after the first draw.
- The DOM shim gives an `option` its text as value when it has no `value` attribute, and a test fails without the fix.
