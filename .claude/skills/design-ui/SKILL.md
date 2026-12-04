---
name: design-ui
description: Use when designing a new page, section, form or interaction for arakun.dev before building it, or redesigning one - deciding what it shows, its states and how it behaves.
---

# design-ui: design it before you build it

Settle what a visitor sees and does before the code. The output is a short design with
a mockup the user approved.

## Steps

1. **The job.** Who lands here, from where (search, a link, the app, the docs), and the
   one thing they should do next. Read the issue; open the neighboring pages on
   arakun.dev in both themes.
2. **Borrow before you invent.** The shared pieces are in `src/components/ui.tsx`
   (buttons, the install line, cards, `PageHeader`) and `chrome.tsx`; the tokens in
   `src/styles.css`. Find the closest section that works this way and reuse its layout.
3. **Every state and size**, written down:

   | Case                                                  | Ask                                                |
   | ----------------------------------------------------- | -------------------------------------------------- |
   | Narrow (390px), tablet, wide                          | what stacks, what hides, what scrolls              |
   | Dark (default) and light                              | every color from a variable                        |
   | Reduced motion                                        | what shows instead of the animation                |
   | No JavaScript, and the Markdown copy                  | is the content still there for agents and crawlers |
   | Loading, error, empty (a form, the changelog, search) | what the visitor sees and can do                   |
   | Long content                                          | a long title, a long release list                  |

4. **How it behaves:** keyboard reach and focus order; every control with an
   accessible name; motion from the `motion` package, once, respecting reduced motion;
   the head (title, description, link preview card) if it is a page (`new-page`); words
   with `site-copy`.
5. **Mock it.** A text sketch in the chat for structure; an HTML artifact
   (`arakun-artifacts`, or a static file opened in a browser) with the real token values
   for look; screenshots of a quick `pnpm dev` spike for interaction. Show the user and
   iterate. With nobody to approve it, mark the write-up "not approved yet" and stop.
6. **Write it down** in the Linear issue: the job, the cases, the behavior, the
   mockup, and what was decided against.

Done when the user approved it. Then build (`lfg`), with `design-system` first if it
needs a new token or shared component.
