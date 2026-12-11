---
name: deps
description: Use when adding, updating or removing an npm package on the site, handling a Dependabot pull request, or when a package fails on Workers or in the bundle check.
---

# deps: packages

Keep them few (AGENTS.md): every package must run on Cloudflare Workers and adds to the
bundle the Worker ships.

Outside `lfg`, AGENTS.md still applies: find or open the issue in Linear's Website team and
claim it, branch from `origin/main`, and at the end ask the user
before you open a pull request (never a draft).

## Before adding one

1. **Is it already there?** `package.json`; much is covered by what the site has
   (`motion`, `hls.js`, `shiki`, the `unified` and `remark` tools, `satori`).
2. **License:** never GPL, LGPL or AGPL; the site is AGPL-3.0 and also offered under
   other terms. Check `pnpm view <pkg> license`. Anything unusual: ask the user first.
3. **Workers:** no Node-only APIs (`fs`, `child_process`, native addons) in what the
   Worker runs. A build-time package (Vite, MDX, OG images) is a `devDependency`.
4. **Weight:** `pnpm view <pkg> dist.unpacked dependencies`. The build runs
   `workers-bundle-check`, which fails on a bundle over its limits.

## Adding or updating

```sh
pnpm add <pkg>            # or pnpm add -D <pkg> for build time only
pnpm update <pkg>
pnpm install --frozen-lockfile && pnpm build && pnpm exec cf deploy --prebuilt --dry-run
```

Commit `pnpm-lock.yaml` with it, as `build(deps): add <pkg> for <what>`; the code that
uses it is its own `feat` or `fix` commit. The pull request says why each new package
is needed. Upgrading `cf` or `@cloudflare/*`: run `pnpm typecheck`, which regenerates the
Worker types. `live/` has its own `package.json` and lockfile: update it with
`pnpm --dir live update <pkg>`.

## Dependabot

Read the changelog between the versions, run the checks, look at the preview for
anything visible, and say what you checked in a comment. Don't merge it.
