---
name: worker
description: Use when changing what runs on the server for arakun.ai - server functions, the contact form, the waitlist, beta invites, support chat, docs search, redirects, bindings, secrets, rate limits or analytics.
---

# worker: the server side of the site

The site is one Cloudflare Worker (`cloudflare.config.ts`, `arakun-website`), with TanStack
Start's server functions (`createServerFn` in `src/contact-send.ts`, `src/waitlist.ts`,
`src/beta.ts`, `src/releases.ts`) and server routes (`src/routes/api.docs.*`, `dl.*`,
`install*`). `src/start.ts` holds the request middleware (docs.arakun.dev, server errors
to PostHog). Collecting an email already has a pattern: `joinWaitlist` in
`src/waitlist.ts` stores a PostHog person; reuse it before adding a new store. The live poll is a second Worker in `live/` (its own README, `package.json` and
`cloudflare.config.ts`). Use the `cf` CLI for Cloudflare, not Wrangler.

## Rules

- **Input is hostile.** Validate every field a server function or route takes; never
  let a visitor name an email address, URL or file to act on (the contact form picks
  the inbox from the topic). Take keys, tokens and paths out of anything you forward.
- **Rate limits** for anything new a visitor can call: a `bindings.rateLimit()` in
  `cloudflare.config.ts`, like `CONTACT_LIMIT` (used in `src/contact-delivery.ts`), with the
  next unused `namespace`.
- **Secrets** via `pnpm exec cf workers secrets update <NAME> --worker arakun-website`,
  never in code or `bindings.text()`; `.dev.vars` for
  `pnpm dev` (git ignores it). A preview has no secrets: the feature must say so
  plainly rather than fail.
- **Bindings and vars** go in `cloudflare.config.ts`; `pnpm typecheck` regenerates the
  types from it.
- **The runtime:** `nodejs_compat` is on, but no `fs`, `child_process` or native
  modules. Fetch with timeouts; cache GitHub-style lookups (`src/releases.ts` shows the
  pattern: ten minutes, last good answer on failure).
- **Privacy:** PostHog in the browser only after consent; the Worker sends server errors
  and the events of forms a visitor submits (`captureServerEvent`). A new kind of data
  collected or sent goes in the privacy policy: `src/routes/privacy.tsx`, its Markdown
  copy in `src/markdown.ts`, and `pages.privacy.updated` in `src/site.ts`.
- **Custom domains:** keep every entry in `routes` (arakun.ai, www.arakun.ai,
  arakun.dev, www.arakun.dev, docs.arakun.dev); a deploy without one detaches it.

## Steps

1. Logic in a plain `src/*.ts` module with a `node:test` test (`tdd`); the server
   function or route stays thin.
2. Try it with `pnpm dev` and `.dev.vars`. In `pnpm dev`, the contact form's help and
   bug topics log the ticket or issue, and emails show in Local Explorer
   (http://localhost:3000/cdn-cgi/local/explorer).
3. `sh .claude/skills/lfg/checks.sh --run` (includes `cf deploy --dry-run`).
4. In the pull request, list any secret, binding, DNS or dashboard step a person must
   do, and document a new one in the README.
