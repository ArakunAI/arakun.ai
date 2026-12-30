# 7. Move the site to Astro

Date: 2026-12-30. Status: accepted.

## Context

The site is TanStack Start: every page is a React app. A page where nothing moves, such as
a blog post or /privacy, still loads React, the router and the code of the whole page. On
the build of 2026-12-30 that is 165 to 231 kB of JavaScript, gzipped, before a chunk asks
for more (`node tools/page-js.ts <origin> <path>...`):

| Page        | JavaScript |
| ----------- | ---------- |
| `/`         | 230.9 kB   |
| `/features` | 170.8 kB   |
| `/download` | 217.0 kB   |
| `/pro`      | 222.3 kB   |
| `/about`    | 174.2 kB   |
| `/privacy`  | 230.7 kB   |
| `/contact`  | 214.4 kB   |
| `/help`     | 167.4 kB   |
| `/blog`     | 169.1 kB   |
| A blog post | 169.7 kB   |

We want a page to be HTML and CSS, with JavaScript only for the parts that move.

## Decision

- The site moves to Astro 7 with `@astrojs/cloudflare`, which reads `cloudflare.config.ts`
  and builds into `.cloudflare/output/`, so `cf deploy --prebuilt` and the preview deploy
  stay as they are.
- Pages are `.astro` files in `src/pages/`. The React components stay. One that needs the
  browser is an island (`client:load`, `client:visible`, `client:idle`); one that only
  renders is used without a directive and ships no JavaScript.
- Every page is rendered per request (`output: 'server'`), none at build time. Each page
  shows the latest release from GitHub, and the redirects by host, country and cookie
  must run on every request. Astro's docs don't say that middleware runs for a
  prerendered page on Workers.
- `src/middleware.ts` replaces `src/start.ts`, in the same order.
- `/nl/...` and `/es/...` are rewrites in the middleware to the page at its English path,
  not Astro's i18n routing. `src/site-language.ts` stays the one place for the rules, no
  page file is copied, and a page with no translation falls back as before.
- The language of a request is kept in an `AsyncLocalStorage` in the middleware, since
  the Worker renders several requests at once. `src/i18n.ts` reads it through a function
  the middleware hands over, because that module also loads in the browser.
- The blog keeps its own build (`vite/blog.ts`), not content collections: it also writes
  the Markdown copies, checks authors and components, and falls back per translation.
- It lands in one cutover. The work goes to the branch `astro`, one pull request per
  step, and `astro` merges into `main` when every URL answers as before.

We did not choose: a second Worker that takes over paths one at a time (the header,
footer, styles and languages would live twice); a rewrite without React (most work, most
risk in the contact form, the poll and the tickets); or staying on TanStack Start.

## Consequences

- Islands share no React context. What reached a component through a provider or the
  router comes another way: on the server from the request's scope (`src/page-scope.ts`),
  in the browser from JSON the layout writes into the page (`src/site-data.ts`), and
  between islands as an event.
- The header, the footer and the cookie banner are Astro markup with one small script
  (`src/site-client.ts`), so a page with nothing else that moves loads no React.
- A page's body is a React component that Astro renders to HTML
  (`src/components/pages/`). A part that needs React comes in as an island through a
  named slot, as the hero's app window does on the home page.
- What a click does on the download buttons, the install lines, the questions, the "On
  this page" list and the captures is in `src/site-client.ts`, as listeners on the
  document. The same markup then works in plain HTML and inside an island, and
  `/features`, `/about` and the landing pages load 7 kB of JavaScript and no React.
- The page holds every platform's download. A script in the head writes the visitor's
  system on `<html>` and CSS shows the one that fits, so the button no longer changes
  after the page loads.
- A page change is a full page load. The browser moves between the two documents with a
  view transition (`@view-transition` in `src/styles.css`); a script in the head gives it
  the same types as before, so the motion is unchanged where the browser can do it.
  Astro's `ClientRouter` would have kept the old behavior in every browser, but every
  script on the page would then have to set itself up again after each change.
- Links are fetched ahead through speculation rules, which need no JavaScript and leave
  out `/dl` and the install scripts, where a fetch counts as a download.
- `@rivi-software/deploy-watch` is not carried over. It moved a tab that stayed open
  across a deploy onto the new build at its next page change; a page change now loads the
  new build by itself.
- Until the cutover, `astro` builds with `astro build`, not `cf build`: `cf` refuses a
  project with two frameworks installed. The TanStack routes stay in the tree to read,
  unbuilt and outside the typecheck, until their page has moved.
- A change on `main` to a page that `astro` already moved must be made on both.
- Biome reads only the code fence of an `.astro` file, so two of its rules are off there,
  and `tsc` does not check the markup. `@astrojs/check` does, but needs TypeScript 6 or
  older; add it when it supports TypeScript 7.
- `@astrojs/cloudflare` adds a KV binding for sessions and an Images binding unless told
  not to. Neither is used, so `astro.config.ts` turns both off.
