---
name: site-release
description: Use when a new Arakun version is released and the site needs its fallback version, the docs version or a changelog entry fixed, or when the changelog or downloads on the site look wrong.
---

# site-release: a new app version on the site

The site follows GitHub by itself: within ten minutes of a release on ArakunHQ/arakun,
the version on the home page and in the footer, every download button and the
changelog update, with no deploy (README "On a new release" and "The changelog syncs
from GitHub"). What needs a pull request:

## Steps

1. **Check the release exists** (`gh release list --repo ArakunHQ/arakun -L 3`); if it
   isn't published yet, say so and stop. Then check it has a file for each platform (`*-linux-x86_64.tar.gz`,
   `*-linux-arm64.tar.gz`, `*-windows-x86_64.zip`, `*-macos-arm64.dmg` or `.tar.gz`):
   `gh release view v<version> --repo ArakunHQ/arakun --json assets --jq '.assets[].name'`.
   A release still uploading waits; names that changed need `ARCHIVES` in
   `src/releases.ts` updated.
2. **The fallback and the docs version, together:** `version` (and `released`, kept for
   reference) in `src/site.ts`, and `version` in `docs/docs.json`. They must be equal or
   the build fails. Check they match before you start: Mintlify's agent sometimes bumps
   `docs/docs.json` alone, and a mismatch on `main` is a bug to fix first (`fix:`).
3. **The docs:** what changed for users in this release (`docs-sync`).
4. **The changelog entry:** the page shows the entry the app's version bump wrote at the
   top of the release notes. If it is wrong or missing, fix it on GitHub (edit the
   release) or add an entry to `notes` in `src/release-notes.ts`, which wins:
   `'v<version>': { title, publishedAt, changes: [[area, change], ...] }`.
5. **Check:** `pnpm build`, then `/changelog`, `/download` and the footer on
   `pnpm dev`. On arakun.dev, allow ten minutes for the cache.

The commit: `docs: update the docs for v<version>` when it carries the docs, or
`fix: set the site's release to v<version>` for the version alone.
