# 3. Translate the blog, post by post, as MDX files

Date: 2026-12-05. Status: accepted. Changes ADR 0002, which kept the blog English.

## Context

ADR 0002 left the blog in English. A Dutch or Spanish reader who follows the nav from a
translated page then lands on English pages, and the posts are much of what the site
says. We want the blog in the same languages as the marketing pages.

A post is long prose with components (charts, flows, tables) whose props hold text.
Message files with one key per string fit buttons and headlines, not articles.

## Decision

- **Which pages:** the blog index, each post, and the author and category pages are
  translated pages, at `/nl/blog/...` and `/es/blog/...`.
- **The blog's own text** (buttons, labels, the byline, author bios, category names) is
  in the message files, like the rest of the site.
- **A post's translation** is a second MDX file, `content/blog/<language>/<slug>.mdx`,
  with the English post's slug. Its frontmatter holds only the text: `title`,
  `description`, `seoTitle` and `cardTitle`. Dates, authors, categories, the cover and
  `featured` come from the English post, so they can't differ. The build fails on any
  other key, and on a translation without an English post.
- **What stays English:** app mockups (`AppMock`, `Terminal`), quotes from other people,
  and the files machines read (the Markdown copies, `llms.txt`).
- **No translation yet:** the post shows in English on the translated page, marked
  `lang="en"`, as a missing message shows the English text.
- **Going live** follows ADR 0002: the blog is indexed in a language once that language
  is in `liveLanguages`.

## Consequences

- Translated posts don't go through POEditor. A person reviews them in the pull
  request, as they would an English post.
- A change to an English post needs the same change in each translation. The build only
  checks the frontmatter, not that the bodies say the same thing.
- Each translation is its own chunk, so a page loads one language's body only.
