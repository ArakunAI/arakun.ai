---
name: docs-sync
description: Use when the app changed and the site's docs must follow - after an Arakun release, a changed command, flag, shortcut or setting, or when docs are reported out of date.
---

# docs-sync: keep the docs in step with the app

The docs follow the README and `docs/` of ArakunAI/arakun. When the app changes, the
pages here go stale silently. This finds what changed and updates every page it touches.

## Steps

1. **What changed in the app**, between the version the docs show (`version` in
   `docs/docs.json`) and the target (a tag, or `main`):

   ```sh
   gh api repos/ArakunAI/arakun/compare/v<old>...v<new> --jq '.files[].filename' |
     grep -E '^(README\.md|docs/|release-notes/|src/(keymap|control)\.rs)'
   gh release view v<new> --repo ArakunAI/arakun        # the entry for people
   ```

   Read the changed README sections and app docs pages, and the release entry.
2. **Map each change to pages here:** `grep -rln '<command|flag|setting|word>' docs/`.
   Typical: `the-arakun-command.mdx` for a command, `keyboard-shortcuts.mdx` for a
   shortcut, `install.mdx` for install steps, an agent's page (`claude-code.mdx`...) for
   an agent change, a renamed word everywhere (the app's "Words in the interface").
3. **Update each page** (the `docs-page` rules). A removed feature: remove it from the
   docs, don't leave a note. A new feature with no page: a new page in its group.
4. **The version:** bump `version` in `docs/docs.json` and in `src/site.ts` together,
   with `released` (`site-release`), or the build fails.
5. **Check:** `pnpm build`, `npx mint validate`, `npx mint broken-links`, Vale.

The pull request is `docs: update the docs for v<new>` and lists each app change with
the page that now covers it, and anything left for a later one.
