---
name: debug
description: Use when something on arakun.ai is broken - a page error, a 404 or 500, wrong content, a broken link, a failing form, a build that fails - before proposing any fix.
---

# debug: cause first, then fix

No fix before you can say what causes it and show it. A skill pack of your own for
systematic debugging still applies; this one adds where to look on this site.

Outside `lfg`, AGENTS.md still applies: find or open the issue in Linear's Website team and
claim it, branch from `origin/main`, and at the end ask the user
before you open a pull request (never a draft).

## Steps

1. **Read the report**: the page URL, the browser, the theme, screenshots. Search for
   an earlier fix: `git log --oneline -S '<symbol>'`.
2. **Reproduce.** The cheapest that shows it:
   - live: `curl -sI https://arakun.ai/<path>`, or the page as Markdown
     (`/docs/<slug>.md`, `Accept: text/markdown`);
   - locally: `pnpm dev` (http://localhost:3000), with `.dev.vars` for the secrets a
     feature needs;
   - the built Worker: `pnpm preview`;
   - a pull request: its preview deploy (the `preview` skill).
     Note where it happens and where it doesn't: a bug only on arakun.ai and not in a
     preview often comes from a secret, a binding, a custom domain or the cache.
3. **Find which part it is**, using the README's "Where things are": a page in
   `src/routes/`, a shared fact in `src/site.ts`, the docs pipeline (`vite/docs.ts`,
   `src/docs.ts`), the blog (`vite/blog.ts`), the GitHub sync (`src/releases.ts`, which
   falls back to `src/release-notes.ts`), the contact form, the Worker entry
   (`src/start.ts`).
4. **Collect evidence.** The browser console and network tab; `pnpm exec cf observability tail --worker arakun-website` for the
   live Worker if you have access; PostHog's error tracking for exceptions (the
   `posthog` skills); the build's own error, read from its first line.
5. **Find the cause.** One hypothesis at a time, tested with the smallest change. Done
   when you can say in one sentence why it happens and why only there.
6. **Fix with a test** where the logic is in `src/*.ts` (the `tdd` cycle), or a check
   in the browser for a page. Look for the same mistake in its siblings.
7. **Check and record.** Inside `lfg`, hand back at its step 4. On its own:
   `sh .claude/skills/lfg/checks.sh --run` and the `anti-slop` pass.

## Traps here

- **Caches.** The changelog and downloads are cached for ten minutes; the shared cache
  works only on a custom domain. Wait or bypass before you call a fix broken.
- **Two renderers.** A docs page that works on arakun.ai may break in Mintlify's
  preview, and the other way round (`docs-page`).
- **Three failed fixes** mean the model of the code is wrong: stop and tell the user
  what you ruled out.
