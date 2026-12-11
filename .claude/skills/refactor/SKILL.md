---
name: refactor
description: Use when changing the structure of the site's code without changing what a visitor sees - extracting a component, moving logic out of a route, renaming, removing duplication.
---

# refactor: same site, better shape

A refactor changes nothing a visitor sees: the pages, their HTML, the Markdown copies
and the link preview cards stay the same. Its commits use the `refactor` type.

Outside `lfg`, AGENTS.md still applies: find or open the issue in Linear's Website team and
claim it, branch from `origin/main`, and at the end ask the user
before you open a pull request (never a draft).

## Steps

1. **Pin the behavior.** Run `pnpm test`; where the logic you move has no test, write
   one first against what it does now (`tdd`). For a page, save before screenshots in
   both themes, and the Markdown copy (`curl -s localhost:3000/<path>.md`).
2. **One kind of move per commit:** extract a component into `src/components/`, move
   logic from a route into a `src/*.ts` module (so it can be tested), rename to the
   glossary's word, delete duplication.
3. **Keep the facts in one place.** Anything that repeats a version, URL or label goes
   back to `src/site.ts`; styles to the CSS variables in `src/styles.css`.
4. **Check:** `sh .claude/skills/lfg/checks.sh --run`, the same tests unchanged, and the
   pages compared to the before screenshots. A test you had to change, or a page that
   looks different, means behavior changed.
5. A refactor that needs a visible change is two pull requests.
