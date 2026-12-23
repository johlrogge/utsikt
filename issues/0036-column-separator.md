---
status: open
---

# A separator for column resizers

Asked by MDMA (question 799), quoted in part as data:

> 3. Column resizers (pointer drag on a separator; keys too).

## Done when

- `div` takes `role: "separator"`, `aria-orientation`, `aria-valuenow`/`min`/`max` and `tabindex: "0"`. The pointer moves through #35, keys through `onKey`, and widths are state written as custom properties on the list.

About 8 lines; needs #35.
