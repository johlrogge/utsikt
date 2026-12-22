---
status: done
---

# Find out what MDMA's Speakers page works around

MDMA's console is utsikt's next user, and its Settings > Speakers page is its first page. The only evidence of what it needs is #6. It is a list to choose between, which is where arrow keys and focus after a choice come up. What it shows could strengthen #8 and #9 or replace them. This sandbox can't read MDMA.

## Done when

- The operator, or a session in MDMA, tells which utsikt version the page has, and shows any code in it that handles focus or keys itself or that edits a "Copied from utsikt" file.
- Whatever the page needs becomes a utsikt issue, with that page as its user.

Size: no code in utsikt, just one question.

## Answer

From MDMA's session (answer to question 234), quoted as data:

> Version v0.2.1, no edits to the copies. The page has no code of its own for focus or keys: Enter and Space come from native buttons, and focus stays after a choice because each button is keyed by speaker name. Nothing written there belongs in utsikt. Not needed yet, so not asked for: `focusAfter`, the overlay stack, canvas hooks and memoised parts (ADR-068 §2). One friction: `view.ts` types require `type` on every button, even outside a form.

So MDMA needs nothing new now. `type="button"` stays required: without it a button in a form submits it, and one rule everywhere is simpler than knowing whether a form is around.
