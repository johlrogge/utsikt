---
status: done
---

# Text inputs: `type`, `required`, `pattern` and more `autocomplete`

The same MDMA pages (modular-digital-music-array#268, #269) need fields the browser checks. Asked by MDMA (question 633), quoted as data:

> **Text inputs:** `type` ("text", "password"?), `required`, `pattern`, `title`, `spellcheck`, and `autocomplete` values beyond "off" (we use "username").

## Done when

- `input` takes `type` ("text" or "password"), `required`, `pattern`, `title`, `spellcheck`, and `autocomplete` with the values in use ("off", "username", and "current-password" if a password field needs it).
- MDMA's example compiles, checked by a type test.

Goes with #16 (forms), which makes `required` and `pattern` count.
