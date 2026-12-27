# Roadmap: utsikt

Where utsikt goes next. Each section is a direction an open issue can serve, with `roadmap: <key>`. Nothing here is built until a page needs it.

## MDMA's console, page by page {#console}

MDMA's console is the next user. Each of its pages that runs into something utsikt should own becomes an issue, with that page as its user. Things the console has said it doesn't need yet, such as canvas hooks, wait until a page asks for them. Ludwig's page keeps working on every release, and MDMA's beacon may come after the console.

## The same keys and focus on every page {#behaviours}

Focus, typed text and keyboard use should behave alike on every page, without each page solving them again. utsikt owns the few shared behaviours that must be the same everywhere, such as menus and dialogs that handle focus and Esc. They are state and actions, never components with a look. A new one comes in only when two pages would otherwise write it twice, or when one page gets it wrong in a way a user notices.

## Read in one sitting {#small}

Someone, or an agent, should be able to read all of utsikt in one sitting and predict what it does. The renderer is most of the code, and each slice has added to it. Work here makes it smaller, or easier to follow, without changing what a page sees: one place per concept, fewer special cases, and a reading order for the sources. Every addition says what it costs in lines, and a section of the README that no page uses anymore can go.

## The next page from the last one {#recipes}

An agent that knows one utsikt page should be able to write the next one. The README's recipes and the tests are how it learns, so they should be ones a page really uses and should all follow one pattern: state, view, action, new state. A recipe that a page had to change to make work is a bug in the recipe.

## Updates a project can take {#updates}

A project copies utsikt at a tag and commits the copy, so every break costs each page work. A release says what breaks and what to change, and the change should be one a project can make in one go. Breaks are fine when they make utsikt smaller or more consistent. They are batched, rather than shipped one by one, when a page has to update anyway.
