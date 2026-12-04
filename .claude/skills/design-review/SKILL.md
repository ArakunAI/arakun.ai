---
name: design-review
description: Use when checking how a site change looks and behaves - visual QA, polish, "it looks off", mobile, light theme - locally or on a pull request's preview, before it is ready.
---

# design-review: look at it like a visitor will

Review what is drawn, not the code. Each finding names the page, where on it, what is
wrong, and the variable or component that fixes it.

## Get the pictures

On `pnpm dev` (http://localhost:3000) or the pull request's preview (the `preview`
skill). For every page the change touches:

- dark (the default) and light: the theme switch in the header, or
  `localStorage.setItem('theme', 'light')` and reload;
- 390px, about 768px, and 1440px wide;
- with reduced motion on, for anything that animates;
- before and after.

A headless browser works where you have one, for example
`npx playwright screenshot --color-scheme light --viewport-size 390,844 <url> light-390.png`
(the site follows the system scheme until a visitor picks one). Open every image and
look at it yourself. Keep them outside the repository.

## Look for

1. **Hierarchy:** one clear first thing per screen; the main action is the obvious one.
2. **Alignment and rhythm:** edges line up; spacing repeats; nothing overflows at 390px.
3. **Consistency:** the same button, card and header as the pages around it.
4. **Color:** variables only; amber only on the one primary thing; contrast holds in both
   themes; images and the mascot fit both.
5. **Motion:** plays once, settles, stops for reduced motion; no layout jump on load.
6. **Access:** focus visible; keyboard reaches everything; images have alt text; headings
   in order.
7. **Words:** short, the glossary's words, no truncation (`site-copy`).
8. **Sharing:** the link preview card for a new or changed page (`/og/<page>.png`).

## Report

Most noticeable first, each with its screenshot. The final before and after, in both
themes, go in the pull request: `tools/pr-assets.sh <file>...` (named files, no glob;
nothing private in the picture).
