# 1. Render the docs on the site, and keep Mintlify for writing

Date: 2026-11-30. Status: replaced by ADR 0005.

## Context

The docs were a Mintlify site at docs.arakun.dev, styled to look like arakun.dev with
Mintlify's theme settings and about 400 lines of CSS that copied the site's values. They
never quite matched, and every change to the site's design had to be copied by hand.

Mintlify's agent writes and updates the pages from changes in the app, and we want to
keep that.

## Decision

- This site renders `docs/*.mdx` and `docs/docs.json` at `/docs/<slug>`, in its own
  header, footer and styles (`vite/docs.ts`, `src/components/docs.tsx`). The pages keep
  Mintlify's format, so Mintlify's agent and its preview keep working.
- We render them ourselves, not with Mintlify's headless Astro starter: the site is
  TanStack Start, and the blog's MDX pipeline already did most of the work.
- We build our own versions of the Mintlify components the pages use, and the build
  fails on any other (`docsComponents` in `src/docs-data.ts`). `docs/.mintlify/AGENTS.md`
  tells Mintlify's agent the same.
- `variables` in `docs/docs.json` must equal the facts in `src/site.ts`.
- Code is highlighted at build time with Shiki, in colors from the site's CSS variables.
  Icons are lucide SVGs, inlined at build time.
- Search and the assistant will use Mintlify's APIs from the Worker (WEBSITE-37).
  docs.arakun.dev will redirect to `/docs` (WEBSITE-38).

## Consequences

- One design for the site and the docs, with no copied values.
- A new Mintlify component needs code here before a page can use it.
- We lose what Mintlify's hosting gave: its web editor, page feedback, previews of pull
  requests on docs.arakun.dev, and its `llms.txt` and `.md` routes until WEBSITE-38
  serves them from here.
