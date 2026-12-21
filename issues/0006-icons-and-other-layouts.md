---
status: done
---

# Icons, and other directories than src and tests

utsikt's second user starts with a page that lists speakers to choose between, with icons. Its views need a few tags and attributes that utsikt lacks, and its project keeps sources and tests in other directories than `src` and `tests`.

## Done when

- A view can have an icon, as `svg` with `use`, and bold text, as `b`. SVG tags get the SVG namespace, and all others get the root's.
- A button can say whether it is pressed, and any tag can have a label or say that it is busy. A state that is false is written out.
- `install` takes the two directories, several levels deep if needed. Without them it does what it did.
- `README.md` and `UPDATING.md` tell how to use both.

Goes with v0.2.0.
