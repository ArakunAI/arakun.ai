---
name: docs-page
description: Use when writing or changing a page in docs/ (Mintlify MDX served at arakun.dev/docs), its navigation in docs/docs.json, or a docs component.
---

# docs-page: one page, two renderers

A docs page is rendered by this site at `/docs/<slug>` and by Mintlify's preview, and
Mintlify's own agent edits these pages too. A page must work in both. The rules are in
the README's "Writing docs" and in `docs/.mintlify/AGENTS.md`; read both first.

## Steps

1. **Check the app.** The docs follow the README of ArakunHQ/arakun and its `docs/`
   (`features.md`, `cli.md` and the rest), at the version in `docs/docs.json`:
   `gh api 'repos/ArakunHQ/arakun/contents/<path>?ref=v<version>' --jq .content | base64 -d`.
   Never document behavior from memory; if the app doesn't do or document it yet, stop
   and ask.
2. **New page or a section?** Search `docs/` first. A topic with a page gets a section
   there; a new page is for a topic no page covers.
3. **The page:** `docs/<slug>.mdx` with `title` and `description` frontmatter; add
   `<slug>` to its group in `docs/docs.json`. Link to other pages as `/<slug>`.
4. **Facts** come from variables: `{{version}}`, `{{installUrl}}`,
   `{{installServerUrl}}`, `{{privacyEmail}}`. The build checks each against
   `docsVariables` in `src/docs-data.ts`, which reads `src/site.ts`. Inside a
   link's URL, write the URL out (Mintlify doesn't fill them in there).
5. **Components:** only those in `docs/.mintlify/AGENTS.md` (`Note`, `Tip`, `Warning`,
   `Danger`, `Check`, `Steps`/`Step`, `Tabs`/`Tab`, `Columns`/`Card`,
   `AccordionGroup`/`Accordion`, `CodeGroup`, `Frame`, `ParamField`), and the HTML
   elements `kbd` and `video`.
   A blank line inside a component around Markdown. Card icons are lucide names.
6. **Images** go in `docs/images/` and are written as `/images/<name>`, inside
   `<Frame>`. One per theme: `className="block dark:hidden"` (light) and
   `className="hidden dark:block"` (dark).
7. **Words:** the brand voice and the app's words (environment, session, palette...);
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

Look at the page in both themes and at 390px. The commit is `docs: …` (no scope).
