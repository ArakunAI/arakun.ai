---
name: blog-post
description: Use when writing, editing or publishing a blog post in content/blog/, or adding its cover, author or category.
---

# blog-post: one MDX file

The README's "Writing a blog post" is the reference; read it first. A post is
`content/blog/<slug>.mdx`, and the file name is its URL.

## Steps

1. **Frontmatter:** `title`, `description` (one or two sentences: the overview, search
   and the link preview card), `published`, `authors`, `categories`; `seoTitle` when
   "<title> · Arakun" is over 60 characters; optional `cardTitle`, `updated`, `featured`
   and `cover`; `draft: true` until it is ready (shows in `pnpm dev`, left out of every
   build).
2. **Authors and categories** must exist in `src/blog-data.ts`; a new author needs a
   square avatar in `public/blog/authors/`.
3. **Body:** `##` sections (they become "On this page"). Components without imports:
   `BarChart`, `Callout`, `StatGrid`/`Stat`, `Figure`, `DataTable`, `Release`,
   `HlsPlayer`, `XPost`, `Flow`, `Layers`, and for the app `AppMock`, `Terminal`, `BeforeAfter`, `Tabs`,
   `Video`. Show only what the app does. Images in `public/blog/<slug>/`.
4. **Versions:** never a release URL; `<Release version="v0.18.1" />`.
5. **Cover:** an entry in `src/covers.ts` from an existing template (`bars`, `layers`,
   `consent`, `player`) with the post's data. A new template is drawn twice (the card
   in `vite/og-art.ts`, the cover in `src/components/blog-covers.tsx`).
6. **Claims:** what a post announces must be released and on the site: a download it
   names is in `ARCHIVES` (`src/releases.ts`) and `site.downloads`. Every number and
   comparison has a source you can link or a measurement you ran (a benchmark post says how it was run). The voice rules: plain, concrete, no
   hype (`anti-slop`).
7. **Check:** `pnpm build` (fails on an unknown author, category or component), Vale on
   `content`, lychee for links (`lychee --base-url https://arakun.dev content`), and the
   post in both themes at 390px and wide, with its card at `/og/blog/<slug>.png`.

Publishing is removing `draft` (or setting `published` to the day it goes out) in a
pull request; the merge deploys it. The commit is `feat(blog): …` for a new post,
`fix(blog): …` for a correction.
