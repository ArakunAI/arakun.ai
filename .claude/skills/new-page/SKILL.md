---
name: new-page
description: Use when adding a page to arakun.ai (a new file in src/pages/), or changing a page's title, description, link preview card or place in the sitemap.
---

# new-page: a page and everything that points at it

A page is more than its route: its facts, head, link preview card, sitemap entry,
Markdown copy and the links to it all come from one entry. Design it first with
`design-ui` when its layout is new.

## Steps

1. **The entry in `pages`** (`src/site.ts`): `path`, `updated` (the day it last changed
   in substance), `label`, `tab` (the browser tab and search title, about 60 characters
   at most), `title`, `lead`, and `description` if the lead doesn't serve as one. From
   this entry the site builds the sitemap (`src/pages/sitemap.xml.ts`), `llms.txt`
   and the link preview card (`ogCards` in `src/og-cards.ts`).
2. **The page:** `src/pages/<name>.astro`, following `features.astro` or `about.astro`:

   ```astro
   ---
   import { <Name>Page } from '#/components/pages/<name>'
   import Site from '#/layouts/Site.astro'
   import { localPage } from '#/page-text'
   import { innerPageHead } from '#/seo'
   ---

   <Site head={innerPageHead(localPage('<key>'))}>
     <<Name>Page />
   </Site>
   ```

   The body is a React component in `src/components/pages/<name>.tsx`, with `PageHeader`
   and the shared pieces from `src/components/ui.tsx`. Astro renders it to HTML. Only a
   part that needs React in the browser is an island (`client:load`, `client:visible`),
   passed in through a named slot. `tsc` does not check `.astro` markup, so open the page.
3. **The card:** every entry in `pages` gets one. For a drawing on it, add the page to
   `scenes` or `arts` in `src/og-cards.ts`; check the result at `/og/<name>.png`.
4. **The Markdown copy** for agents: the path in `MARKDOWN_PATHS` and its body in
   `staticBodies`, both in `src/markdown.ts`, so `/<name>.md` and
   `Accept: text/markdown` work.
5. **Links to it:** the header or footer (`src/components/chrome.tsx`) only if it is a
   main page; otherwise from the pages it belongs with.
6. **Words:** `site-copy` for the title, lead and description; a fact (version, URL)
   only from `src/site.ts`.
7. **Check:** `sh .claude/skills/lfg/checks.sh --run`, then the page in both themes at
   390px and wide (`design-review`), `/<name>.md`, `/og/<name>.png`, and `/sitemap.xml`.

Renaming or removing a page breaks its URL: that is a breaking change (`!` and a
`BREAKING CHANGE:` line naming what replaces it), with a redirect from the old path
(`worker`).
