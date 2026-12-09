---
name: web-perf
description: Use when making arakun.ai faster or lighter - slow pages, Lighthouse or Core Web Vitals (LCP, CLS, INP), bundle size, images, fonts or Worker response time - and to measure a change against main.
---

# web-perf: measure, change, measure

No change without a number before and after, taken the same way.

## Measure

- **Lab:** Lighthouse on the built site, mobile, several runs (take the median):

  ```sh
  pnpm build && pnpm preview          # or the pull request's preview, or arakun.ai
  npx lighthouse http://localhost:4173/<path> --preset=perf --form-factor=mobile --quiet --output=json --output-path=./lh.json
  ```

  Keep the reports outside the repository. Compare `largest-contentful-paint`,
  `cumulative-layout-shift`, `total-blocking-time` and the transfer size.
- **Field:** PostHog's web vitals for arakun.ai, if you can read the project (the
  `posthog` skills); they show what visitors get.
- **The bundle:** the sizes `pnpm build` prints for the assets and the Worker bundle in `.cloudflare/output/`.
  `workers-bundle-check` runs after the build.
- **The Worker:** `curl -s -o /dev/null -w '%{time_starttransfer}\n' https://arakun.ai/<path>`
  a few times; GitHub lookups are cached for ten minutes.

## Usual fixes here

- **Images:** the captures in `public/img/` sized for where they show, `loading="lazy"`
  below the fold, width and height set to avoid layout shift.
- **Fonts:** Geist and Geist Mono are self-hosted (`@fontsource-variable`); load only the
  weights in use.
- **Scripts:** heavy pieces (`hls.js`, the support chat, the raccoon animation) loaded
  only when needed; PostHog only after consent already.
- **Motion:** animate transform and opacity, not layout.
- **Packages:** a smaller one or none (`deps`).

## Report

The before and after table in the pull request, with how it was measured and how many
runs. A change that doesn't move the number isn't worth its diff.
