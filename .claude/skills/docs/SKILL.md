---
name: docs
description: Use when a docs page at arakun.ai/docs must be written, changed or brought in step with the app, or when something about the docs is wrong. The docs are another repository, ArakunAI/docs.
---

# docs: they live in ArakunAI/docs

arakun.ai/docs is a Fumadocs site in its own repository, on its own Worker
(ADR 0005). Nothing in this repository renders it, so a change here can't fix a page.

## Steps

1. **Work there:** `gh repo clone ArakunAI/docs` into a folder of its own, and read its
   `AGENTS.md`. Its `docs-page` skill writes a page, and `docs-sync` brings the docs in
   step with an app release.
2. **Then check what this site says about the docs:**
   - `docPath` holds the links into the docs. No build checks them, so open the ones you
     touch.
   - The help center keeps a short list of docs pages by hand.
   - `docs.arakun.dev` still redirects to `/docs` from `src/middleware.ts`.
3. **A renamed or removed page:** the docs repository redirects the old slug, and the
   links here change in a pull request of their own.

`pnpm dev` and a preview deploy have no `/docs`: only arakun.ai has the route to it.
