# Vision: utsikt

*utsikt* is Swedish for a view.

## The developer

Meet **Vera**. She builds web pages for her own tools, and most of the code is written by AI agents that she directs. She reads what they write, and wants to understand all of it. She wants every page tailored to its job, and all of them to behave alike.

## North star

utsikt is the nervous system of a web page: tiny, and easy to reason about. It connects state, view and input in one way, so that tailored code, much of it written with AI, still gives a consistent experience.

## Who it's for

Its maker first; it scratches our own itch. Ludwig's page uses it today, MDMA's console is next, and maybe MDMA's beacon. Others are welcome to use it, but nothing is built for needs we only imagine.

## Why it exists

- **Event-centric frameworks** such as knockout.js spread what happens over subscriptions. To know why something changed, you have to follow the events.
- **Templates in magic strings** hide code where the type checker can't see it.
- **Big component collections** give every page the same parts, whether they fit or not. With AI, tailored code is cheap. What is hard is keeping it consistent.

## What success looks like

- Vera, or an agent, can read all of utsikt in one sitting and predict what it does.
- What the page shows follows from its state. There is one place to look when it is wrong.
- A mistake in a view is a type error, before the page runs.
- Focus, typed text and keyboard use behave the same on every page, without each page solving it again.
- An agent that knows one utsikt page can write the next one.

## Values

- **Tiny.** Leaving something out is the default. A page that needs more writes it itself.
- **Views are data.** Plain typed functions from state to a view. No JSX and no templates in strings.
- **One direction.** State, view, action, new state. Nothing changes behind the page's back.
- **Consistency from the core, tailoring in the page.** utsikt owns behaviour that must be the same everywhere. How a page looks and what it is for belong to the page.
- **Testable in memory**, without a browser.

## Not goals

- npm packages, or a build that needs a bundler.
- Running on the server.
- A big component collection.
- JSX.

## Decided

- **Shared behaviours.** utsikt comes with a few small behaviours that must be the same on every page, such as menus and dialogs that handle focus and Esc. They are state and actions like the rest of the page, never components with a look: how they look belongs to the page. Decided on 2026-12-23, for MDMA's console.

## Open points

To decide when a page needs one of them.

- A router: out, or later when a page needs one?
