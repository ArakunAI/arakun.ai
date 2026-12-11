---
name: tdd
description: Use when building or fixing site logic test-first ("tdd", "test-first", "red-green") - parsing, links, the contact routing, the changelog, anything in src/*.ts.
---

# tdd: test first

Red, green, refactor: watch the test fail for the right reason, then write only enough
code to pass it. A skill pack of your own for test-first discipline still applies; this one
adds where tests live here and how to run them.

Outside `lfg`, AGENTS.md still applies: find or open the issue in Linear's Website team and
claim it, branch from `origin/main`, and at the end ask the user
before you open a pull request (never a draft).

## Where tests live

Unit tests are `src/<name>.test.ts` next to `src/<name>.ts`, on Node's own runner
(`node:test`, `node:assert/strict`), with no framework. Copy the imports and style of
an existing one (`src/download-links.test.ts`, `src/contact.test.ts`).

```sh
pnpm test                               # all of them
node --test src/contact.test.ts         # one file
node --test --test-name-pattern="<name>" src/contact.test.ts
```

Logic belongs in a plain `src/*.ts` module so a test can reach it; a component or a
route imports it. React components and routes have no unit tests here: check them in
the browser (`design-review`) and with the build, which fails on many content mistakes
by itself (an unknown docs component, a missing page, an unknown author).

## The cycle

1. **Red.** One test for one behavior, named for it
   (`'a pre-release sorts after the stable release'`). Run it. Done when it fails on the
   assertion, not on an import or a type error.
2. **Green.** The smallest change that passes; run the whole file.
3. **Refactor** with it green; then `pnpm typecheck` and `pnpm check`.
4. **Edge cases**, each its own test: empty, missing, GitHub unreachable, a bot user
   agent, a long title, a release still uploading files.
5. **Finish.** Inside `lfg`, hand back at its step 4. On its own:
   `sh .claude/skills/lfg/checks.sh --run`, the `anti-slop` pass, then commit the test
   with the code that makes it pass.

## Traps here

- **The Worker runtime:** `nodejs_compat` is on, but code the Worker runs can't use `fs`, `child_process` or native modules; a test
  that passes in Node proves the logic, and `pnpm build` with
  `cf deploy --prebuilt --dry-run` proves it bundles.
- **Network in tests:** never call GitHub or Mintlify from a test; pass the response in.
- **Facts:** a test that needs the version or a URL reads it from `src/site.ts`.
