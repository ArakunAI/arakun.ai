---
name: docs-page
description: Use when writing or changing a page in docs/ (Mintlify MDX served at arakun.dev/docs), its navigation in docs/docs.json, or a docs component.
---

# docs-page: one page, two renderers

A docs page is rendered by this site at `/docs/<slug>` and by Mintlify's preview, and
Mintlify's own agent edits these pages too. A page must work in both. The rules are in
the README's "Writing docs" and in `docs/.mintlify/AGENTS.md`; read both first.

## Steps

1. **Check the app.** The docs follow the README of ArakunHQ/arakun. Read the part of it
   (and the app's `docs/` page) this page covers, at the version the site shows; never
   document behavior from memory.
2. **The page:** `docs/<slug>.mdx` with `title` and `description` frontmatter; add
   `<slug>` to its group in `docs/docs.json`. Link to other pages as `/<slug>`.
3. **Facts** come from variables: `{{version}}`, `{{installUrl}}`,
   `{{installServerUrl}}`, `{{privacyEmail}}`, which must equal `src/site.ts`. Inside a
   link's URL, write the URL out (Mintlify doesn't fill them in there).
4. **Components:** only those in `docs/.mintlify/AGENTS.md` (`Note`, `Tip`, `Warning`,
   `Danger`, `Check`, `Steps`/`Step`, `Tabs`/`Tab`, `Columns`/`Card`,
   `AccordionGroup`/`Accordion`, `CodeGroup`, `Frame`, `ParamField`, `kbd`, `video`).
   A blank line inside a component around Markdown. Card icons are lucide names.
5. **Images** go in `docs/images/`, a real capture per theme where it matters, inside
   `<Frame>`.
6. **Words:** the brand voice and the app's words (environment, session, palette...);
   `site-copy` and `anti-slop` for the text.

A new component is code, not content: build it in `src/components/docs-mdx.tsx`, list it
in `docsComponents` (`src/docs-data.ts`) and in `docs/.mintlify/AGENTS.md`, and give it a
Markdown form in `docsMarkdown` (`vite/docs.ts`).

## Check

```sh
pnpm build                       # fails on an unknown component, a page missing from docs.json, a dead link, an unknown icon
(cd docs && npx mint validate && npx mint broken-links)
PATH="$PWD/node_modules/.bin:$PATH" vale docs
curl -s localhost:3000/docs/<slug>.md   # the Markdown copy agents read, with pnpm dev running
```

Look at the page in both themes and at 390px. The commit scope is `docs`.
