---
name: worker
description: Use when changing what runs on the server for arakun.dev - server functions, the contact form, the waitlist, beta invites, support chat, docs search, redirects, bindings, secrets, rate limits or analytics.
---

# worker: the server side of the site

The site is one Cloudflare Worker (`wrangler.jsonc`, `arakun-website`), with TanStack
Start's server functions (`createServerFn` in `src/contact-send.ts`, `src/waitlist.ts`,
`src/beta.ts`, `src/releases.ts`) and server routes (`src/routes/api.*`, `dl.*`,
`install*`). `src/start.ts` holds the request middleware (docs.arakun.dev, server errors
to PostHog). The live poll is a second Worker in `live/` (its own README).

## Rules

- **Input is hostile.** Validate every field a server function or route takes; never
  let a visitor name an email address, URL or file to act on (the contact form picks
  the inbox from the topic). Take keys, tokens and paths out of anything you forward.
- **Rate limits** for anything a visitor can call: a `ratelimits` entry in
  `wrangler.jsonc`, like `CONTACT_LIMIT`.
- **Secrets** via `wrangler secret put <NAME>`, never in code or `vars`; `.dev.vars` for
  `pnpm dev` (git ignores it). A preview has no secrets: the feature must say so
  plainly rather than fail.
- **Bindings and `vars`** change `wrangler.jsonc`: run `pnpm cf-typegen` and commit
  `worker-configuration.d.ts`.
- **The runtime:** `nodejs_compat` is on, but no `fs`, `child_process` or native
  modules. Fetch with timeouts; cache GitHub-style lookups (`src/releases.ts` shows the
  pattern: ten minutes, last good answer on failure).
- **Privacy:** PostHog in the browser only after consent; the Worker reports errors
  only. A new kind of data collected or sent goes in `/privacy` (`src/routes/privacy.tsx`)
  with its `updated` date.
- **Custom domains:** keep both arakun.dev and www.arakun.dev in `routes`; a deploy
  without one detaches it.

## Steps

1. Logic in a plain `src/*.ts` module with a `node:test` test (`tdd`); the server
   function or route stays thin.
2. Try it with `pnpm dev` and `.dev.vars`; in `pnpm dev`, the contact form logs instead
   of sending.
3. `sh .claude/skills/lfg/checks.sh --run` (includes `wrangler deploy --dry-run`).
4. In the pull request, list any secret, binding, DNS or dashboard step a person must
   do, and document a new one in the README.
