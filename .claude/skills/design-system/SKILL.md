---
name: design-system
description: Use when adding or changing a design token (a CSS variable in src/styles.css) or a shared component in src/components/ui.tsx, or when no token fits what a page needs.
---

# design-system: tokens and shared components

The tokens are the CSS variables in `src/styles.css`, from the Brandbook (colors, fonts,
text sizes, radii), in a dark set (the default) and a light set
(`data-theme="light"` on `<html>`). Shared components are in `src/components/ui.tsx`
and `chrome.tsx`. A change here changes every page.

## Before adding anything

- **Does it exist?** Search `src/styles.css` for the role; most "missing" tokens exist
  under another name.
- **Is it shared?** A token or component is for something used in two places or more.
  A one-off stays in its page, built from existing variables.
- **The brand:** black and white with amber; amber only on the one active or primary
  thing; Geist and Geist Mono. The `arakun-brand` skill of the app repository, or the
  Brandbook canvas, is the source.

## A token

1. Name it for its **role** (`--text-muted`, `--border-strong`), not its value.
2. A value in **both** themes. Check contrast: body text 4.5:1 against its background,
   large text and icons 3:1, in dark and light.
3. Replace the hand-written values it stands for, in the same pull request.

## A shared component

1. In `src/components/ui.tsx` (or its own file in `src/components/`), styled only with
   variables.
2. Accessible by default: a real `<button>` or `<a>`, a visible focus style, the name
   passed in by the caller.
3. Every state: hover, focus, active, disabled, and loading if it does work. Motion
   through the `motion` package, honoring reduced motion.
4. If docs or blog content can use it, it also needs its Markdown form and its place
   in the allowed component list (`docs-page`, `blog-post`).

## Check

`pnpm check` and `pnpm build`, then `design-review` on two pages that use it, in both
themes and at 390px.
